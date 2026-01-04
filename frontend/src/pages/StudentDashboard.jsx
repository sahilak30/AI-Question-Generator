import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { RadioGroup, RadioGroupItem } from '../components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { toast } from '../hooks/use-toast';
import { BookOpen, Upload, LogOut, User, ClipboardList, CheckCircle, Clock, FileQuestion } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const StudentDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  
  const [assignments, setAssignments] = useState([]);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [showAnswerDialog, setShowAnswerDialog] = useState(false);
  const [submissions, setSubmissions] = useState([]);
  const [pdfFile, setPdfFile] = useState(null);
  const [totalMarks, setTotalMarks] = useState(50);
  const [marksPerQuestion, setMarksPerQuestion] = useState(5);
  const [questionType, setQuestionType] = useState('mcq');
  const [loading, setLoading] = useState(false);
  const [practiceQuestions, setPracticeQuestions] = useState([]);

  useEffect(() => {
    fetchAssignments();
    fetchSubmissions();
  }, []);

  const fetchAssignments = async () => {
    try {
      const response = await axios.get(`${API}/student/assignments`);
      setAssignments(response.data.assignments || []);
    } catch (error) {
      console.error('Error fetching assignments:', error);
    }
  };

  const fetchSubmissions = async () => {
    try {
      const response = await axios.get(`${API}/student/submissions`);
      setSubmissions(response.data.submissions || []);
    } catch (error) {
      console.error('Error fetching submissions:', error);
    }
  };

  const handleStartAssignment = async (assignment) => {
    if (assignment.submitted) {
      toast({
        title: 'Already submitted',
        description: 'You have already submitted this assignment',
        variant: 'destructive'
      });
      return;
    }

    try {
      const response = await axios.get(`${API}/student/assignments/${assignment.id}`);
      setSelectedAssignment(response.data);
      setAnswers(new Array(response.data.questions_data.length).fill(null));
      setShowAnswerDialog(true);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load assignment',
        variant: 'destructive'
      });
    }
  };

  const handleSubmitAssignment = async () => {
    if (answers.some(a => a === null)) {
      toast({
        title: 'Incomplete',
        description: 'Please answer all questions before submitting',
        variant: 'destructive'
      });
      return;
    }

    try {
      await axios.post(`${API}/student/submissions`, {
        assignment_id: selectedAssignment.id,
        answers: answers
      });
      
      toast({
        title: 'Submitted!',
        description: 'Your assignment has been submitted successfully'
      });
      
      setShowAnswerDialog(false);
      setSelectedAssignment(null);
      setAnswers([]);
      await fetchAssignments();
      await fetchSubmissions();
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.detail || 'Failed to submit assignment',
        variant: 'destructive'
      });
    }
  };

  const handleGeneratePracticeQuestions = async (e) => {
    e.preventDefault();
    if (!pdfFile) {
      toast({
        title: 'No file selected',
        description: 'Please upload a PDF file',
        variant: 'destructive'
      });
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('file', pdfFile);

    try {
      const response = await axios.post(
        `${API}/student/generate-questions?total_marks=${totalMarks}&marks_per_question=${marksPerQuestion}&question_type=${questionType}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      
      setPracticeQuestions(response.data.questions || []);
      toast({
        title: 'Questions generated!',
        description: `Generated ${response.data.questions?.length || 0} ${questionType === 'mcq' ? 'MCQ' : 'paragraph'} practice questions for you.`
      });
    } catch (error) {
      toast({
        title: 'Generation failed',
        description: error.response?.data?.detail || 'Failed to generate questions',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white sticky top-0 z-50 shadow-sm">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-900 rounded-lg">
                <BookOpen className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Student Dashboard</h1>
                <p className="text-xs text-gray-600">Course: {user?.course}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 rounded-lg">
                <User className="h-4 w-4 text-gray-600" />
                <span className="text-sm text-gray-900 font-medium">{user?.name}</span>
              </div>
              <Button
                onClick={handleLogout}
                variant="outline"
                className="border-gray-300 text-gray-700 hover:bg-gray-100"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-8 space-y-8">
        <Tabs defaultValue="assignments" className="w-full">
          <TabsList className="grid w-full max-w-2xl mx-auto grid-cols-3 bg-gray-100">
            <TabsTrigger value="assignments" className="data-[state=active]:bg-white data-[state=active]:text-gray-900">
              <ClipboardList className="h-4 w-4 mr-2" />
              Assignments
            </TabsTrigger>
            <TabsTrigger value="practice" className="data-[state=active]:bg-white data-[state=active]:text-gray-900">
              <FileQuestion className="h-4 w-4 mr-2" />
              Practice
            </TabsTrigger>
            <TabsTrigger value="submissions" className="data-[state=active]:bg-white data-[state=active]:text-gray-900">
              <CheckCircle className="h-4 w-4 mr-2" />
              My Submissions
            </TabsTrigger>
          </TabsList>

          {/* Assignments Tab */}
          <TabsContent value="assignments" className="mt-6">
            <div className="max-w-4xl mx-auto space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">My Assignments</h2>
                <p className="text-gray-600">Complete assignments assigned to your course</p>
              </div>

              {assignments.length === 0 ? (
                <Card className="border border-gray-200">
                  <CardContent className="pt-6 text-center text-gray-600">
                    No assignments available yet
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4">
                  {assignments.map((assignment) => (
                    <Card key={assignment.id} className="border border-gray-200">
                      <CardContent className="pt-6">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <h3 className="font-semibold text-gray-900 text-lg">{assignment.title}</h3>
                            <p className="text-sm text-gray-600 mt-1">
                              Questions: {assignment.questions.length}
                            </p>
                            <p className="text-sm text-gray-600">
                              Due: {new Date(assignment.due_date).toLocaleString()}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {assignment.submitted ? (
                              <>
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  Submitted
                                </span>
                                {assignment.submission?.graded && (
                                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                    Marks: {assignment.submission.marks_obtained}
                                  </span>
                                )}
                              </>
                            ) : (
                              <>
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                                  <Clock className="h-3 w-3 mr-1" />
                                  Pending
                                </span>
                                <Button
                                  onClick={() => handleStartAssignment(assignment)}
                                  className="bg-gray-900 text-white hover:bg-gray-800"
                                >
                                  Start
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* Practice Tab */}
          <TabsContent value="practice" className="mt-6">
            <Card className="max-w-3xl mx-auto border border-gray-200">
              <CardHeader>
                <CardTitle className="text-gray-900 flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  Generate Practice Questions
                </CardTitle>
                <CardDescription className="text-gray-600">
                  Upload a PDF and get personalized practice questions with answers
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleGeneratePracticeQuestions} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="practice-questionType" className="text-gray-700">Question Type</Label>
                    <Select value={questionType} onValueChange={setQuestionType}>
                      <SelectTrigger className="border-gray-300">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mcq">Multiple Choice Questions (MCQ)</SelectItem>
                        <SelectItem value="paragraph">Full-Length Paragraph Answers</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-gray-500">
                      {questionType === 'mcq' 
                        ? 'Get MCQ questions with options and correct answers explained'
                        : 'Get descriptive questions with complete model answers and diagram descriptions'}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="practice-pdf" className="text-gray-700">Upload PDF</Label>
                    <Input
                      id="practice-pdf"
                      type="file"
                      accept=".pdf"
                      onChange={(e) => setPdfFile(e.target.files[0])}
                      required
                      className="border-gray-300"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="practice-totalMarks" className="text-gray-700">Total Marks</Label>
                      <Input
                        id="practice-totalMarks"
                        type="number"
                        value={totalMarks}
                        onChange={(e) => setTotalMarks(parseInt(e.target.value))}
                        min="5"
                        required
                        className="border-gray-300"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="practice-marksPerQuestion" className="text-gray-700">Marks per Question</Label>
                      <Input
                        id="practice-marksPerQuestion"
                        type="number"
                        value={marksPerQuestion}
                        onChange={(e) => setMarksPerQuestion(parseInt(e.target.value))}
                        min="1"
                        required
                        className="border-gray-300"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-gray-900 text-white hover:bg-gray-800"
                  >
                    {loading ? 'Generating...' : 'Generate Practice Questions'}
                  </Button>
                </form>

                {practiceQuestions.length > 0 && (
                  <div className="mt-8 space-y-4">
                    <h3 className="font-semibold text-gray-900">Your Practice Questions ({practiceQuestions.length})</h3>
                    {practiceQuestions.map((q, idx) => (
                      <Card key={idx} className="border border-gray-200">
                        <CardContent className="pt-6">
                          <p className="font-medium text-gray-900 mb-3">
                            Q{idx + 1}. {q.question_text} ({q.marks} marks)
                          </p>
                          {q.question_type === 'mcq' && q.options ? (
                            <div className="space-y-2 mb-3">
                              {q.options.map((opt, i) => (
                                <div
                                  key={i}
                                  className={`p-2 rounded text-sm ${
                                    i === q.correct_answer
                                      ? 'bg-green-50 text-green-900 font-medium'
                                      : 'bg-gray-50 text-gray-700'
                                  }`}
                                >
                                  {String.fromCharCode(65 + i)}. {opt}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="mb-3 p-3 bg-gray-50 rounded">
                              <p className="text-xs font-semibold text-gray-700 mb-1">Type: Paragraph/Descriptive</p>
                              <p className="text-sm text-gray-600">This requires a detailed written answer</p>
                            </div>
                          )}
                          {q.answer_scheme && (
                            <div className="mt-3 p-3 bg-blue-50 rounded">
                              <p className="text-xs font-semibold text-blue-900 mb-1">
                                {q.question_type === 'paragraph' ? 'Model Answer:' : 'Answer:'}
                              </p>
                              <p className="text-sm text-blue-800 whitespace-pre-wrap">{q.answer_scheme}</p>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Submissions Tab */}
          <TabsContent value="submissions" className="mt-6">
            <div className="max-w-4xl mx-auto space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">My Submissions</h2>
                <p className="text-gray-600">View your submitted assignments and grades</p>
              </div>

              {submissions.length === 0 ? (
                <Card className="border border-gray-200">
                  <CardContent className="pt-6 text-center text-gray-600">
                    No submissions yet
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4">
                  {submissions.map((sub) => (
                    <Card key={sub.id} className="border border-gray-200">
                      <CardContent className="pt-6">
                        <div className="flex justify-between items-start">
                          <div>
                            <h3 className="font-semibold text-gray-900">{sub.assignment_title}</h3>
                            <p className="text-sm text-gray-600 mt-1">
                              Submitted: {new Date(sub.submitted_at).toLocaleString()}
                            </p>
                          </div>
                          <div className="text-right">
                            {sub.graded ? (
                              <div>
                                <p className="text-2xl font-bold text-gray-900">{sub.marks_obtained}</p>
                                <p className="text-sm text-gray-600">Marks</p>
                              </div>
                            ) : (
                              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                                Pending Grading
                              </span>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </main>

      {/* Answer Assignment Dialog */}
      <Dialog open={showAnswerDialog} onOpenChange={setShowAnswerDialog}>
        <DialogContent className="bg-white max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-gray-900">{selectedAssignment?.title}</DialogTitle>
            <DialogDescription className="text-gray-600">
              Answer all questions and submit your assignment
            </DialogDescription>
          </DialogHeader>

          {selectedAssignment && (
            <div className="mt-4 space-y-6">
              {selectedAssignment.questions_data.map((question, qIdx) => (
                <Card key={question.id} className="border border-gray-200">
                  <CardContent className="pt-6">
                    <p className="font-medium text-gray-900 mb-4">
                      Q{qIdx + 1}. {question.question_text} ({question.marks} marks)
                    </p>
                    
                    <RadioGroup
                      value={answers[qIdx]?.toString()}
                      onValueChange={(value) => {
                        const newAnswers = [...answers];
                        newAnswers[qIdx] = parseInt(value);
                        setAnswers(newAnswers);
                      }}
                      className="space-y-2"
                    >
                      {question.options.map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center space-x-2 p-3 rounded hover:bg-gray-50 border border-gray-200">
                          <RadioGroupItem value={optIdx.toString()} id={`q${qIdx}-opt${optIdx}`} />
                          <Label htmlFor={`q${qIdx}-opt${optIdx}`} className="flex-1 cursor-pointer text-gray-900">
                            {String.fromCharCode(65 + optIdx)}. {opt}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                  </CardContent>
                </Card>
              ))}

              <div className="flex gap-3 pt-4 sticky bottom-0 bg-white pb-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAnswerDialog(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmitAssignment}
                  className="flex-1 bg-gray-900 text-white hover:bg-gray-800"
                >
                  Submit Assignment
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default StudentDashboard;
