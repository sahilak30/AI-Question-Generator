import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { toast } from '../hooks/use-toast';
import { BookOpen, Upload, FileText, Plus, LogOut, User, ClipboardList, BarChart3, CheckCircle } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const FacultyDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  
  const [pdfFile, setPdfFile] = useState(null);
  const [totalMarks, setTotalMarks] = useState(100);
  const [marksPerQuestion, setMarksPerQuestion] = useState(5);
  const [questionType, setQuestionType] = useState('mcq');
  const [generatedQuestions, setGeneratedQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [myQuestions, setMyQuestions] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [showCreateAssignment, setShowCreateAssignment] = useState(false);
  const [selectedQuestions, setSelectedQuestions] = useState([]);
  const [assignmentTitle, setAssignmentTitle] = useState('');
  const [assignmentCourse, setAssignmentCourse] = useState('');
  const [assignmentDueDate, setAssignmentDueDate] = useState('');
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [showSubmissions, setShowSubmissions] = useState(false);

  useEffect(() => {
    fetchMyQuestions();
    fetchAssignments();
  }, []);

  const fetchMyQuestions = async () => {
    try {
      const response = await axios.get(`${API}/faculty/questions`);
      setMyQuestions(response.data.questions || []);
    } catch (error) {
      console.error('Error fetching questions:', error);
    }
  };

  const fetchAssignments = async () => {
    try {
      const response = await axios.get(`${API}/faculty/assignments`);
      setAssignments(response.data.assignments || []);
    } catch (error) {
      console.error('Error fetching assignments:', error);
    }
  };

  const handleGenerateQuestions = async (e) => {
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
        `${API}/faculty/generate-questions?total_marks=${totalMarks}&marks_per_question=${marksPerQuestion}&question_type=${questionType}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      
      setGeneratedQuestions(response.data.questions || []);
      toast({
        title: 'Questions generated!',
        description: `Generated ${response.data.questions?.length || 0} ${questionType === 'mcq' ? 'MCQ' : 'paragraph'} questions successfully.`
      });
      await fetchMyQuestions();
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

  const handleCreateAssignment = async (e) => {
    e.preventDefault();
    if (selectedQuestions.length === 0) {
      toast({
        title: 'No questions selected',
        description: 'Please select at least one question',
        variant: 'destructive'
      });
      return;
    }

    try {
      await axios.post(`${API}/faculty/assignments`, {
        title: assignmentTitle,
        course: assignmentCourse,
        questions: selectedQuestions,
        due_date: new Date(assignmentDueDate).toISOString()
      });
      
      toast({
        title: 'Assignment created!',
        description: 'Assignment has been assigned to students'
      });
      
      setShowCreateAssignment(false);
      setAssignmentTitle('');
      setAssignmentCourse('');
      setAssignmentDueDate('');
      setSelectedQuestions([]);
      await fetchAssignments();
    } catch (error) {
      toast({
        title: 'Failed to create assignment',
        description: error.response?.data?.detail || 'Something went wrong',
        variant: 'destructive'
      });
    }
  };

  const handleViewSubmissions = async (assignment) => {
    try {
      const response = await axios.get(`${API}/faculty/assignments/${assignment.id}/submissions`);
      setSubmissions(response.data.submissions || []);
      setSelectedAssignment(response.data.assignment);
      setShowSubmissions(true);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load submissions',
        variant: 'destructive'
      });
    }
  };

  const handleGradeSubmission = async (submissionId, marks) => {
    try {
      await axios.put(`${API}/faculty/submissions/${submissionId}/grade`, {
        marks_obtained: parseInt(marks)
      });
      
      toast({
        title: 'Graded!',
        description: 'Submission has been graded'
      });
      
      // Refresh submissions
      if (selectedAssignment) {
        handleViewSubmissions(selectedAssignment);
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to grade submission',
        variant: 'destructive'
      });
    }
  };

  const toggleQuestionSelection = (questionId) => {
    if (selectedQuestions.includes(questionId)) {
      setSelectedQuestions(selectedQuestions.filter(id => id !== questionId));
    } else {
      setSelectedQuestions([...selectedQuestions, questionId]);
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
                <h1 className="text-xl font-bold text-gray-900">Faculty Dashboard</h1>
                <p className="text-xs text-gray-600">Manage questions and assignments</p>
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
        <Tabs defaultValue="generate" className="w-full">
          <TabsList className="grid w-full max-w-2xl mx-auto grid-cols-3 bg-gray-100">
            <TabsTrigger value="generate" className="data-[state=active]:bg-white data-[state=active]:text-gray-900">
              <FileText className="h-4 w-4 mr-2" />
              Generate
            </TabsTrigger>
            <TabsTrigger value="assignments" className="data-[state=active]:bg-white data-[state=active]:text-gray-900">
              <ClipboardList className="h-4 w-4 mr-2" />
              Assignments
            </TabsTrigger>
            <TabsTrigger value="questions" className="data-[state=active]:bg-white data-[state=active]:text-gray-900">
              <Plus className="h-4 w-4 mr-2" />
              My Questions
            </TabsTrigger>
          </TabsList>

          {/* Generate Questions Tab */}
          <TabsContent value="generate" className="mt-6">
            <Card className="max-w-3xl mx-auto border border-gray-200">
              <CardHeader>
                <CardTitle className="text-gray-900 flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  Generate Questions from PDF
                </CardTitle>
                <CardDescription className="text-gray-600">
                  Upload a PDF and AI will generate questions based on total marks
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleGenerateQuestions} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="questionType" className="text-gray-700">Question Type</Label>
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
                        ? 'Generate MCQ questions with 4 options and answer schemes'
                        : 'Generate descriptive questions with detailed paragraph answers and diagram descriptions'}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="pdf" className="text-gray-700">Upload PDF</Label>
                    <Input
                      id="pdf"
                      type="file"
                      accept=".pdf"
                      onChange={(e) => setPdfFile(e.target.files[0])}
                      required
                      className="border-gray-300"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="totalMarks" className="text-gray-700">Total Marks</Label>
                      <Input
                        id="totalMarks"
                        type="number"
                        value={totalMarks}
                        onChange={(e) => setTotalMarks(parseInt(e.target.value))}
                        min="5"
                        required
                        className="border-gray-300"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="marksPerQuestion" className="text-gray-700">Marks per Question</Label>
                      <Input
                        id="marksPerQuestion"
                        type="number"
                        value={marksPerQuestion}
                        onChange={(e) => setMarksPerQuestion(parseInt(e.target.value))}
                        min="1"
                        required
                        className="border-gray-300"
                      />
                    </div>
                  </div>

                  <p className="text-sm text-gray-600">
                    This will generate approximately {Math.floor(totalMarks / marksPerQuestion)} questions
                  </p>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-gray-900 text-white hover:bg-gray-800"
                  >
                    {loading ? 'Generating...' : 'Generate Questions'}
                  </Button>
                </form>

                {generatedQuestions.length > 0 && (
                  <div className="mt-8 space-y-4">
                    <h3 className="font-semibold text-gray-900">Generated Questions ({generatedQuestions.length})</h3>
                    {generatedQuestions.map((q, idx) => (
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
                              <p className="text-sm text-gray-600">Students will write detailed answers for this question</p>
                            </div>
                          )}
                          {q.answer_scheme && (
                            <div className="mt-3 p-3 bg-blue-50 rounded">
                              <p className="text-xs font-semibold text-blue-900 mb-1">
                                {q.question_type === 'paragraph' ? 'Model Answer:' : 'Answer Scheme:'}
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

          {/* Assignments Tab */}
          <TabsContent value="assignments" className="mt-6">
            <div className="max-w-5xl mx-auto space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Assignments</h2>
                  <p className="text-gray-600">Create and manage assignments</p>
                </div>
                <Button
                  onClick={() => setShowCreateAssignment(true)}
                  className="bg-gray-900 text-white hover:bg-gray-800"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Create Assignment
                </Button>
              </div>

              {assignments.length === 0 ? (
                <Card className="border border-gray-200">
                  <CardContent className="pt-6 text-center text-gray-600">
                    No assignments yet. Create your first assignment!
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4">
                  {assignments.map((assignment) => (
                    <Card key={assignment.id} className="border border-gray-200">
                      <CardContent className="pt-6">
                        <div className="flex justify-between items-start">
                          <div>
                            <h3 className="font-semibold text-gray-900 text-lg">{assignment.title}</h3>
                            <p className="text-sm text-gray-600 mt-1">
                              Course: <span className="font-medium">{assignment.course}</span>
                            </p>
                            <p className="text-sm text-gray-600">
                              Questions: {assignment.questions.length} | Due: {new Date(assignment.due_date).toLocaleDateString()}
                            </p>
                          </div>
                          <Button
                            onClick={() => handleViewSubmissions(assignment)}
                            variant="outline"
                            className="border-gray-300"
                          >
                            <BarChart3 className="h-4 w-4 mr-2" />
                            View Submissions
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* My Questions Tab */}
          <TabsContent value="questions" className="mt-6">
            <Card className="max-w-5xl mx-auto border border-gray-200">
              <CardHeader>
                <CardTitle className="text-gray-900">My Question Bank</CardTitle>
                <CardDescription className="text-gray-600">
                  All questions you've generated ({myQuestions.length})
                </CardDescription>
              </CardHeader>
              <CardContent>
                {myQuestions.length === 0 ? (
                  <p className="text-center text-gray-600">No questions yet. Generate some questions to get started!</p>
                ) : (
                  <div className="space-y-4">
                    {myQuestions.map((q, idx) => (
                      <Card key={q.id} className="border border-gray-200">
                        <CardContent className="pt-4">
                          <p className="font-medium text-gray-900">
                            {q.question_text} ({q.marks} marks)
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Create Assignment Dialog */}
      <Dialog open={showCreateAssignment} onOpenChange={setShowCreateAssignment}>
        <DialogContent className="bg-white max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-gray-900">Create New Assignment</DialogTitle>
            <DialogDescription className="text-gray-600">
              Select questions and assign to a course
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleCreateAssignment} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label className="text-gray-700">Assignment Title</Label>
              <Input
                value={assignmentTitle}
                onChange={(e) => setAssignmentTitle(e.target.value)}
                placeholder="e.g., Midterm Exam"
                required
                className="border-gray-300"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-gray-700">Course (e.g., CSE3P)</Label>
                <Input
                  value={assignmentCourse}
                  onChange={(e) => setAssignmentCourse(e.target.value.toUpperCase())}
                  placeholder="CSE3P"
                  required
                  className="border-gray-300"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-gray-700">Due Date</Label>
                <Input
                  type="datetime-local"
                  value={assignmentDueDate}
                  onChange={(e) => setAssignmentDueDate(e.target.value)}
                  required
                  className="border-gray-300"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-gray-700">Select Questions ({selectedQuestions.length} selected)</Label>
              <div className="border border-gray-300 rounded-lg p-4 max-h-96 overflow-y-auto space-y-2">
                {myQuestions.map((q) => (
                  <div
                    key={q.id}
                    onClick={() => toggleQuestionSelection(q.id)}
                    className={`p-3 rounded cursor-pointer border transition-colors ${
                      selectedQuestions.includes(q.id)
                        ? 'border-gray-900 bg-gray-50'
                        : 'border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <div className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center ${
                        selectedQuestions.includes(q.id)
                          ? 'border-gray-900 bg-gray-900'
                          : 'border-gray-300'
                      }`}>
                        {selectedQuestions.includes(q.id) && (
                          <CheckCircle className="h-4 w-4 text-white" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm text-gray-900">{q.question_text}</p>
                        <p className="text-xs text-gray-600 mt-1">{q.marks} marks</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCreateAssignment(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1 bg-gray-900 text-white hover:bg-gray-800"
              >
                Create Assignment
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Submissions Dialog */}
      <Dialog open={showSubmissions} onOpenChange={setShowSubmissions}>
        <DialogContent className="bg-white max-w-5xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-gray-900">Submissions - {selectedAssignment?.title}</DialogTitle>
            <DialogDescription className="text-gray-600">
              View and grade student submissions
            </DialogDescription>
          </DialogHeader>

          {submissions.length === 0 ? (
            <p className="text-center text-gray-600 py-8">No submissions yet</p>
          ) : (
            <div className="mt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Submitted At</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Marks</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {submissions.map((sub) => (
                    <TableRow key={sub.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium text-gray-900">{sub.student_name}</p>
                          <p className="text-sm text-gray-600">{sub.student_email}</p>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {new Date(sub.submitted_at).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        {sub.graded ? (
                          <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">
                            Graded
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                            Pending
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {sub.graded ? (
                          <span className="font-medium text-gray-900">{sub.marks_obtained}</span>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {!sub.graded && (
                          <Input
                            type="number"
                            placeholder="Marks"
                            min="0"
                            className="w-24 border-gray-300"
                            onBlur={(e) => {
                              if (e.target.value) {
                                handleGradeSubmission(sub.id, e.target.value);
                              }
                            }}
                          />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FacultyDashboard;
