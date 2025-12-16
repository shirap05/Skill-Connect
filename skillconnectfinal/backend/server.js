const express = require("express");
const bodyParser = require("body-parser");
const fs = require("fs");
const path = require("path");
const cors = require("cors");
const bcrypt = require("bcryptjs");

const app = express();
const PORT = 3000;
const SALT_ROUNDS = 10;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, "frontend")));

const STUDENT_FILE = "students.json";
const TEACHER_FILE = "teachers.json";
const COURSE_FILE = "courses.json";

// --- Helper functions ---
function readUsers(fileName) {
  if (!fs.existsSync(fileName)) return [];
  const data = fs.readFileSync(fileName, "utf-8");
  return JSON.parse(data || "[]");
}

function writeUsers(fileName, users) {
  fs.writeFileSync(fileName, JSON.stringify(users, null, 2));
}
function readCourses() {
  if (!fs.existsSync(COURSE_FILE)) return [];
  const data = fs.readFileSync(COURSE_FILE, "utf-8");
  return JSON.parse(data || "[]");
}

function writeCourses(courses) {
  fs.writeFileSync(COURSE_FILE, JSON.stringify(courses, null, 2));
}

function validatePassword(password) {
  if (password.length < 8) return "Password must be at least 8 characters long";
  if (!/[A-Z]/.test(password))
    return "Password must contain at least one uppercase letter";
  if (!/[a-z]/.test(password))
    return "Password must contain at least one lowercase letter";
  if (!/[0-9]/.test(password))
    return "Password must contain at least one number";
  if (!/[!@#$%^&*]/.test(password))
    return "Password must contain at least one special character (!@#$%^&*)";
  return null;
}

// --- Signup Routes ---
app.post("/signup/student", async (req, res) => {
  const { name, email, username, password, interests, level } = req.body;
  const users = readUsers(STUDENT_FILE);

  const error = validatePassword(password);
  if (error) return res.status(400).json({ message: error });

  if (users.find((u) => u.username === username)) {
    return res.status(400).json({ message: "User already exists" });
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  users.push({
    name,
    email,
    username,
    password: hashedPassword,
    interests,
    level,
    activeCourses: [],
    completedCourses: [],
    averageScore: 0,
    certificates: [],
  });

  writeUsers(STUDENT_FILE, users);
  res.json({ message: "Signup successful" });
});

app.post("/signup/teacher", async (req, res) => {
  const {
    name,
    email,
    username,
    password,
    expertise,
    qualification,
    bio,
    years,
  } = req.body;
  const users = readUsers(TEACHER_FILE);

  const error = validatePassword(password);
  if (error) return res.status(400).json({ message: error });

  if (users.find((u) => u.username === username)) {
    return res.status(400).json({ message: "User already exists" });
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  users.push({
    name,
    email,
    username,
    password: hashedPassword,
    expertise,
    qualification,
    bio,
    years,
    activeCourses: [],
    totalStudents: 0,
    averageRating: 0,
    monthlyEarnings: 0,
    messages: [],
    courseStats: [],
  });

  writeUsers(TEACHER_FILE, users);
  res.json({ message: "Signup successful" });
});

// --- Login Route ---
app.post("/login", async (req, res) => {
  const { identifier, password, role } = req.body;
  const fileName = role === "teacher" ? TEACHER_FILE : STUDENT_FILE;
  const users = readUsers(fileName);

  const isEmail = identifier.includes("@");
  const user = isEmail
    ? users.find((u) => u.email === identifier)
    : users.find((u) => u.username === identifier);

  if (!user) return res.status(401).json({ message: "Invalid credentials" });

  const match = await bcrypt.compare(password, user.password);
  if (!match) return res.status(401).json({ message: "Invalid credentials" });

  res.json({
    message: "Login successful",
    username: user.username,
    name: user.name,
    role,
  });
});

// --- Check Username ---
app.get("/check-username", (req, res) => {
  const { username, role } = req.query;
  const fileName = role === "teacher" ? TEACHER_FILE : STUDENT_FILE;
  const users = readUsers(fileName);

  if (users.find((u) => u.username.toLowerCase() === username.toLowerCase())) {
    return res.status(400).json({ message: "Username is already taken" });
  }
  res.json({ message: "Username available" });
});

// --- Teacher Dashboard Data ---
app.get("/dashboard/teacher/:username", (req, res) => {
  const username = req.params.username;
  const teachers = readUsers(TEACHER_FILE);
  const teacher = teachers.find((t) => t.username === username);
  if (!teacher) return res.status(404).json({ message: "Teacher not found" });

  const dashboardData = {
    name: teacher.name,
    activeCourses: teacher.activeCourses.map((c) => {
      const course = readCourses().find((course) => course.id === c.id);
      return course ? { id: course.id, title: course.title } : c;
    }),
    totalStudents: teacher.totalStudents,
    averageRating: teacher.averageRating,
    monthlyEarnings: teacher.monthlyEarnings,
    courseStats: teacher.courseStats,
    messages: teacher.messages,
  };

  res.json(dashboardData);
});

// --- POST Add Course ---
// --- POST Add Course ---
app.post("/api/courses", (req, res) => {
  const {
    title,
    instructorName, // human-readable name
    instructorUsername, // actual username of teacher
    category,
    description,
    level,
    durationWeeks,
    price,
    learningObjectives,
    prerequisites,
    image,
    schedule,
  } = req.body;

  const courses = readCourses();
  const newId = courses.length > 0 ? courses[courses.length - 1].id + 1 : 1;

  const newCourse = {
    id: newId,
    title,
    instructorName,
    instructorUsername, // <-- important
    category,
    description,
    level,
    durationWeeks,
    price,
    learningObjectives,
    prerequisites,
    image,
    schedule,
    rating: 0,
    icon: "fas fa-book",
  };

  courses.push(newCourse);
  writeCourses(courses);

  res
    .status(201)
    .json({ message: "Course added successfully", course: newCourse });
});
// --- NEW: GET Course by ID ---
app.get("/api/courses/:id", (req, res) => {
  const courseId = parseInt(req.params.id, 10);
  const courses = readCourses();

  const course = courses.find((c) => c.id === courseId);
  if (!course) {
    return res.status(404).json({ message: "Course not found" });
  }

  res.json(course);
});

// DELETE /api/courses/:id
app.delete("/api/courses/:id", (req, res) => {
  const courseId = parseInt(req.params.id, 10);

  let courses = readCourses(); // your existing function to read courses.json
  const index = courses.findIndex((c) => c.id === courseId);

  if (index === -1) {
    return res.status(404).json({ error: "Course not found" });
  }

  courses.splice(index, 1); // remove course
  writeCourses(courses); // your existing function to write to courses.json

  res.json({ message: "Course deleted successfully" });
});

// --- NEW: GET All Courses ---
app.get("/api/courses", (req, res) => {
  const courses = readCourses();
  res.json(courses);
});

// --- Student Dashboard Data ---
app.get("/dashboard/student/:username", (req, res) => {
  const username = req.params.username;
  const users = readUsers(STUDENT_FILE);

  const student = users.find((u) => u.username === username);
  if (!student) return res.status(404).json({ message: "Student not found" });

  const dashboardData = {
    name: student.name,
    activeCourses: student.activeCourses,
    completedCourses: student.completedCourses,
    averageScore: student.averageScore,
    certificates: student.certificates,
  };

  res.json(dashboardData);
});

app.post("/student/:username/add-course", (req, res) => {
  const { username } = req.params;
  const { id, title, duration } = req.body;
  const users = readUsers(STUDENT_FILE);

  const student = users.find((s) => s.username === username);
  if (!student) return res.status(404).json({ message: "Student not found" });

  if (student.activeCourses.find((c) => c.id === id))
    return res.status(400).json({ message: "Course already added" });

  student.activeCourses.push({ id, title, duration, progress: 0, score: null });
  writeUsers(STUDENT_FILE, users);
  res.json({ message: "Course added", activeCourses: student.activeCourses });
});

// --- Update student course progress ---
app.put("/student/:username/courses/:courseId", (req, res) => {
  const { username, courseId } = req.params;
  const { progress, completed, score, certificate } = req.body;

  const users = readUsers(STUDENT_FILE);
  const student = users.find((s) => s.username === username);
  if (!student) return res.status(404).json({ message: "Student not found" });

  const course = student.activeCourses.find((c) => c.id === courseId);
  if (!course)
    return res.status(404).json({ message: "Active course not found" });

  if (progress < 0 || progress > 100)
    return res.status(400).json({ message: "Invalid progress value" });

  course.progress = progress;

  if (completed) {
    student.completedCourses.push({ ...course, score });
    student.activeCourses = student.activeCourses.filter(
      (c) => c.id !== courseId
    );

    if (certificate) student.certificates.push({ courseId, ...certificate });
  }

  const totalScore = student.completedCourses.reduce(
    (sum, c) => sum + (c.score || 0),
    0
  );
  student.averageScore =
    student.completedCourses.length > 0
      ? parseFloat((totalScore / student.completedCourses.length).toFixed(2))
      : 0;

  writeUsers(STUDENT_FILE, users);
  res.json({ message: "Course updated", student });
});

// --- GET courses for a specific teacher ---
app.get("/api/courses/teacher/:username", (req, res) => {
  const username = req.params.username;

  const courses = readCourses().filter(
    (c) => c.instructorUsername === username
  );

  res.json(courses);
});

app.post("/api/enroll", (req, res) => {
  const { studentId, courseId } = req.body;

  if (!studentId || !courseId) {
    return res.status(400).json({ message: "Missing studentId or courseId" });
  }

  // Load students
  const students = JSON.parse(fs.readFileSync("students.json"));
  const student = students.find((s) => s.username === studentId);
  if (!student) return res.status(404).json({ message: "" });

  // Check if already enrolled
  if (!student.enrolledCourses) student.enrolledCourses = [];
  if (student.enrolledCourses.includes(courseId)) {
    return res.status(400).json({ message: "Already enrolled" });
  }

  // Enroll student
  student.enrolledCourses.push(courseId);

  // Update teacher count
  const courses = JSON.parse(fs.readFileSync("courses.json"));
  const course = courses.find((c) => c.id === courseId);
  const teachers = JSON.parse(fs.readFileSync("teachers.json"));
  const teacher = teachers.find(
    (t) => t.username === course.instructorUsername
  );
  if (teacher)
    teacher.activeCoursesCount = (teacher.activeCoursesCount || 0) + 1;

  // Save files
  fs.writeFileSync("students.json", JSON.stringify(students, null, 2));
  fs.writeFileSync("teachers.json", JSON.stringify(teachers, null, 2));

  res.json({
    message: "Enrolled successfully",
    enrolledCourses: student.enrolledCourses,
  });
});

app.listen(PORT, () =>
  console.log(`🚀 Server running at http://localhost:${PORT}`)
);
