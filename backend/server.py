from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
from PyPDF2 import PdfReader
import io
from emergentintegrations.llm.chat import LlmChat, UserMessage


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_HOURS = 24 * 7  # 7 days

# OpenAI Config
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


# ===== MODELS =====

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    role: str  # "student" or "faculty"
    course: Optional[str] = None  # For students: CSE3P format
    password_hash: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str
    course: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    role: str
    course: Optional[str] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse


class Question(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    question_text: str
    options: Optional[List[str]] = None  # [A, B, C, D] for MCQ, None for paragraph
    correct_answer: Optional[int] = None  # Index of correct option (0-3) for MCQ, None for paragraph
    marks: int
    answer_scheme: Optional[str] = None  # Explanation for faculty
    question_type: str = "mcq"  # "mcq" or "paragraph"
    created_by: str  # user_id
    source: str  # "faculty" or "student"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class QuestionCreate(BaseModel):
    question_text: str
    options: Optional[List[str]] = None
    correct_answer: Optional[int] = None
    marks: int
    answer_scheme: Optional[str] = None
    question_type: str = "mcq"


class GenerateQuestionsRequest(BaseModel):
    total_marks: int
    marks_per_question: Optional[int] = 5


class Assignment(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    faculty_id: str
    course: str  # CSE3P format
    questions: List[str]  # question IDs
    due_date: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class AssignmentCreate(BaseModel):
    title: str
    course: str
    questions: List[str]
    due_date: datetime


class Submission(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    student_id: str
    assignment_id: str
    answers: List[int]  # Indices of selected answers for each question
    marks_obtained: Optional[int] = None
    graded: bool = False
    graded_by: Optional[str] = None
    graded_at: Optional[datetime] = None
    submitted_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class SubmissionCreate(BaseModel):
    assignment_id: str
    answers: List[int]


class GradeSubmission(BaseModel):
    marks_obtained: int


# ===== HELPER FUNCTIONS =====

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))


def create_token(user_id: str) -> str:
    payload = {
        'user_id': user_id,
        'exp': datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get('user_id')
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except Exception as e:
        raise HTTPException(status_code=401, detail="Invalid token")


async def extract_text_from_pdf(file: UploadFile) -> str:
    """Extract text from uploaded PDF file"""
    try:
        content = await file.read()
        pdf_reader = PdfReader(io.BytesIO(content))
        text = ""
        for page in pdf_reader.pages:
            text += page.extract_text()
        return text
    except Exception as e:
        logger.error(f"Error extracting PDF text: {e}")
        raise HTTPException(status_code=400, detail="Could not extract text from PDF")


async def generate_questions_with_ai(pdf_text: str, total_marks: int, marks_per_question: int, user_role: str, question_type: str = "mcq") -> List[dict]:
    """Generate questions using OpenAI via emergentintegrations"""
    try:
        num_questions = total_marks // marks_per_question
        
        # Initialize chat with gpt-5.2
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"question-gen-{uuid.uuid4()}",
            system_message="You are an expert educator who generates high-quality questions from educational content."
        ).with_model("openai", "gpt-5.2")
        
        if question_type == "mcq":
            # MCQ Generation
            if user_role == "faculty":
                prompt = f"""Based on the following educational content, generate exactly {num_questions} multiple-choice questions.
Each question should be worth {marks_per_question} marks.

For EACH question, provide:
1. Question text
2. Four options (A, B, C, D)
3. Correct answer (specify which option: A, B, C, or D)
4. Answer scheme/explanation (why this is the correct answer and teaching points)

Format your response as a JSON array where each question has:
{{
  "question_text": "...",
  "options": ["option A", "option B", "option C", "option D"],
  "correct_answer": 0,  // 0 for A, 1 for B, 2 for C, 3 for D
  "answer_scheme": "Detailed explanation...",
  "question_type": "mcq"
}}

Content:
{pdf_text[:4000]}

Provide ONLY the JSON array, no additional text."""
            else:  # student
                prompt = f"""Based on the following educational content, generate exactly {num_questions} DIFFERENT and UNIQUE practice MCQ questions for student self-study.
These should be DIFFERENT from typical teacher questions - focus on application, understanding, and practice.

For EACH question, provide:
1. Question text
2. Four options (A, B, C, D)
3. Correct answer
4. Brief explanation of the correct answer

Format as JSON array:
{{
  "question_text": "...",
  "options": ["option A", "option B", "option C", "option D"],
  "correct_answer": 0,
  "answer_scheme": "Brief explanation...",
  "question_type": "mcq"
}}

Content:
{pdf_text[:4000]}

Provide ONLY the JSON array, no additional text."""
        else:
            # Paragraph/Descriptive Question Generation
            if user_role == "faculty":
                prompt = f"""Based on the following educational content, generate exactly {num_questions} full-length descriptive questions.
Each question should be worth {marks_per_question} marks and require detailed paragraph answers.

For EACH question, provide:
1. Question text (comprehensive, requiring detailed explanation)
2. A complete model answer in paragraph format (3-5 paragraphs)
3. Include descriptions of any necessary diagrams/illustrations that would enhance the answer
4. Key points that must be covered for full marks

Format your response as a JSON array where each question has:
{{
  "question_text": "...",
  "options": null,
  "correct_answer": null,
  "answer_scheme": "COMPLETE MODEL ANSWER:\\n\\nParagraph 1: ...\\n\\nParagraph 2: ...\\n\\n[DIAGRAM: Description of diagram that should be drawn]\\n\\nKEY POINTS FOR GRADING:\\n- Point 1\\n- Point 2...",
  "question_type": "paragraph"
}}

Content:
{pdf_text[:4000]}

Provide ONLY the JSON array, no additional text."""
            else:  # student
                prompt = f"""Based on the following educational content, generate exactly {num_questions} DIFFERENT practice descriptive questions for student self-study.
These should focus on deep understanding and application.

For EACH question, provide:
1. Question text (requiring detailed explanation)
2. A complete answer in paragraph format
3. Include descriptions of relevant diagrams/illustrations
4. Tips for answering such questions

Format as JSON array:
{{
  "question_text": "...",
  "options": null,
  "correct_answer": null,
  "answer_scheme": "ANSWER:\\n\\nParagraph 1: ...\\n\\n[DIAGRAM: Description of helpful diagram]\\n\\nTIPS: ...",
  "question_type": "paragraph"
}}

Content:
{pdf_text[:4000]}

Provide ONLY the JSON array, no additional text."""
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        # Parse response
        import json
        # Try to extract JSON from response
        response_text = response.strip()
        if response_text.startswith('```json'):
            response_text = response_text[7:]
        if response_text.startswith('```'):
            response_text = response_text[3:]
        if response_text.endswith('```'):
            response_text = response_text[:-3]
        response_text = response_text.strip()
        
        questions = json.loads(response_text)
        
        # Ensure correct format
        for q in questions:
            q['marks'] = marks_per_question
            q['question_type'] = question_type
        
        return questions[:num_questions]
        
    except Exception as e:
        logger.error(f"Error generating questions: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to generate questions: {str(e)}")


# ===== ROUTES =====

@api_router.get("/")
async def root():
    return {"message": "Question Bank Management System API"}


# Authentication Routes
@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserRegister):
    # Check if email ends with @bmsce.ac.in
    if not user_data.email.endswith("@bmsce.ac.in"):
        raise HTTPException(status_code=400, detail="Only @bmsce.ac.in emails are allowed")
    
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Validate role and course
    if user_data.role not in ["student", "faculty"]:
        raise HTTPException(status_code=400, detail="Role must be 'student' or 'faculty'")
    
    if user_data.role == "student" and not user_data.course:
        raise HTTPException(status_code=400, detail="Course is required for students")
    
    # Create user
    user = User(
        email=user_data.email,
        name=user_data.name,
        role=user_data.role,
        course=user_data.course,
        password_hash=hash_password(user_data.password)
    )
    
    doc = user.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.users.insert_one(doc)
    
    # Generate token
    token = create_token(user.id)
    
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse(
            id=user.id,
            email=user.email,
            name=user.name,
            role=user.role,
            course=user.course
        )
    )


@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not verify_password(credentials.password, user['password_hash']):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    token = create_token(user['id'])
    
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse(
            id=user['id'],
            email=user['email'],
            name=user['name'],
            role=user['role'],
            course=user.get('course')
        )
    )


@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user['id'],
        email=current_user['email'],
        name=current_user['name'],
        role=current_user['role'],
        course=current_user.get('course')
    )


# Faculty Routes
@api_router.post("/faculty/generate-questions")
async def generate_questions_from_pdf(
    file: UploadFile = File(...),
    total_marks: int = 100,
    marks_per_question: int = 5,
    question_type: str = "mcq",
    current_user: dict = Depends(get_current_user)
):
    if current_user['role'] != 'faculty':
        raise HTTPException(status_code=403, detail="Only faculty can access this endpoint")
    
    # Extract text from PDF
    pdf_text = await extract_text_from_pdf(file)
    
    # Generate questions
    questions_data = await generate_questions_with_ai(pdf_text, total_marks, marks_per_question, "faculty", question_type)
    
    # Save questions to database
    saved_questions = []
    for q_data in questions_data:
        question = Question(
            question_text=q_data['question_text'],
            options=q_data.get('options'),
            correct_answer=q_data.get('correct_answer'),
            marks=q_data['marks'],
            answer_scheme=q_data.get('answer_scheme', ''),
            question_type=q_data.get('question_type', question_type),
            created_by=current_user['id'],
            source="faculty"
        )
        doc = question.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.questions.insert_one(doc)
        saved_questions.append(question.model_dump())
    
    return {"questions": saved_questions}


@api_router.post("/faculty/assignments")
async def create_assignment(
    assignment_data: AssignmentCreate,
    current_user: dict = Depends(get_current_user)
):
    if current_user['role'] != 'faculty':
        raise HTTPException(status_code=403, detail="Only faculty can create assignments")
    
    assignment = Assignment(
        title=assignment_data.title,
        faculty_id=current_user['id'],
        course=assignment_data.course,
        questions=assignment_data.questions,
        due_date=assignment_data.due_date
    )
    
    doc = assignment.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['due_date'] = doc['due_date'].isoformat()
    await db.assignments.insert_one(doc)
    
    return assignment.model_dump()


@api_router.get("/faculty/assignments")
async def get_faculty_assignments(current_user: dict = Depends(get_current_user)):
    if current_user['role'] != 'faculty':
        raise HTTPException(status_code=403, detail="Only faculty can access this endpoint")
    
    assignments = await db.assignments.find({"faculty_id": current_user['id']}, {"_id": 0}).to_list(1000)
    return {"assignments": assignments}


@api_router.get("/faculty/assignments/{assignment_id}/submissions")
async def get_assignment_submissions(
    assignment_id: str,
    current_user: dict = Depends(get_current_user)
):
    if current_user['role'] != 'faculty':
        raise HTTPException(status_code=403, detail="Only faculty can access this endpoint")
    
    # Verify assignment belongs to faculty
    assignment = await db.assignments.find_one({"id": assignment_id, "faculty_id": current_user['id']}, {"_id": 0})
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    
    # Get all submissions
    submissions = await db.submissions.find({"assignment_id": assignment_id}, {"_id": 0}).to_list(1000)
    
    # Enrich with student data
    for sub in submissions:
        student = await db.users.find_one({"id": sub['student_id']}, {"_id": 0})
        if student:
            sub['student_name'] = student['name']
            sub['student_email'] = student['email']
    
    return {"submissions": submissions, "assignment": assignment}


@api_router.put("/faculty/submissions/{submission_id}/grade")
async def grade_submission(
    submission_id: str,
    grade_data: GradeSubmission,
    current_user: dict = Depends(get_current_user)
):
    if current_user['role'] != 'faculty':
        raise HTTPException(status_code=403, detail="Only faculty can grade submissions")
    
    result = await db.submissions.update_one(
        {"id": submission_id},
        {
            "$set": {
                "marks_obtained": grade_data.marks_obtained,
                "graded": True,
                "graded_by": current_user['id'],
                "graded_at": datetime.now(timezone.utc).isoformat()
            }
        }
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Submission not found")
    
    return {"message": "Submission graded successfully"}


@api_router.get("/faculty/questions")
async def get_faculty_questions(current_user: dict = Depends(get_current_user)):
    if current_user['role'] != 'faculty':
        raise HTTPException(status_code=403, detail="Only faculty can access this endpoint")
    
    questions = await db.questions.find({"created_by": current_user['id'], "source": "faculty"}, {"_id": 0}).to_list(1000)
    return {"questions": questions}


# Student Routes
@api_router.get("/student/assignments")
async def get_student_assignments(current_user: dict = Depends(get_current_user)):
    if current_user['role'] != 'student':
        raise HTTPException(status_code=403, detail="Only students can access this endpoint")
    
    # Get assignments for student's course
    assignments = await db.assignments.find({"course": current_user['course']}, {"_id": 0}).to_list(1000)
    
    # Check which assignments have been submitted
    for assignment in assignments:
        submission = await db.submissions.find_one({
            "assignment_id": assignment['id'],
            "student_id": current_user['id']
        }, {"_id": 0})
        assignment['submitted'] = submission is not None
        if submission:
            assignment['submission'] = submission
    
    return {"assignments": assignments}


@api_router.get("/student/assignments/{assignment_id}")
async def get_assignment_details(
    assignment_id: str,
    current_user: dict = Depends(get_current_user)
):
    if current_user['role'] != 'student':
        raise HTTPException(status_code=403, detail="Only students can access this endpoint")
    
    assignment = await db.assignments.find_one({"id": assignment_id}, {"_id": 0})
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    
    # Get questions
    questions = []
    for q_id in assignment['questions']:
        q = await db.questions.find_one({"id": q_id}, {"_id": 0})
        if q:
            # Remove answer_scheme for students
            q_data = {
                "id": q['id'],
                "question_text": q['question_text'],
                "options": q['options'],
                "marks": q['marks']
            }
            questions.append(q_data)
    
    assignment['questions_data'] = questions
    return assignment


@api_router.post("/student/submissions")
async def submit_assignment(
    submission_data: SubmissionCreate,
    current_user: dict = Depends(get_current_user)
):
    if current_user['role'] != 'student':
        raise HTTPException(status_code=403, detail="Only students can submit assignments")
    
    # Check if already submitted
    existing = await db.submissions.find_one({
        "assignment_id": submission_data.assignment_id,
        "student_id": current_user['id']
    })
    if existing:
        raise HTTPException(status_code=400, detail="Assignment already submitted")
    
    submission = Submission(
        student_id=current_user['id'],
        assignment_id=submission_data.assignment_id,
        answers=submission_data.answers
    )
    
    doc = submission.model_dump()
    doc['submitted_at'] = doc['submitted_at'].isoformat()
    await db.submissions.insert_one(doc)
    
    return submission.model_dump()


@api_router.get("/student/submissions")
async def get_student_submissions(current_user: dict = Depends(get_current_user)):
    if current_user['role'] != 'student':
        raise HTTPException(status_code=403, detail="Only students can access this endpoint")
    
    submissions = await db.submissions.find({"student_id": current_user['id']}, {"_id": 0}).to_list(1000)
    
    # Enrich with assignment data
    for sub in submissions:
        assignment = await db.assignments.find_one({"id": sub['assignment_id']}, {"_id": 0})
        if assignment:
            sub['assignment_title'] = assignment['title']
    
    return {"submissions": submissions}


@api_router.post("/student/generate-questions")
async def generate_student_practice_questions(
    file: UploadFile = File(...),
    total_marks: int = 50,
    marks_per_question: int = 5,
    question_type: str = "mcq",
    current_user: dict = Depends(get_current_user)
):
    if current_user['role'] != 'student':
        raise HTTPException(status_code=403, detail="Only students can access this endpoint")
    
    # Extract text from PDF
    pdf_text = await extract_text_from_pdf(file)
    
    # Generate questions (different from faculty questions)
    questions_data = await generate_questions_with_ai(pdf_text, total_marks, marks_per_question, "student", question_type)
    
    # Save questions
    saved_questions = []
    for q_data in questions_data:
        question = Question(
            question_text=q_data['question_text'],
            options=q_data.get('options'),
            correct_answer=q_data.get('correct_answer'),
            marks=q_data['marks'],
            answer_scheme=q_data.get('answer_scheme', ''),
            question_type=q_data.get('question_type', question_type),
            created_by=current_user['id'],
            source="student"
        )
        doc = question.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.questions.insert_one(doc)
        saved_questions.append(question.model_dump())
    
    return {"questions": saved_questions}


# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
