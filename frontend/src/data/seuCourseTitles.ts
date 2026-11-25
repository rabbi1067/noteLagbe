/**
 * Authentic Southeast University (SEU) Course Catalog Dictionary.
 * Maps both 3-digit legacy/current syllabus codes (e.g. CSE181, CSE263, CSE355)
 * and 4-digit codes (e.g. CSE4263) to official course titles.
 */
export const SEU_OFFICIAL_COURSE_TITLES: Record<string, string> = {
  // 1st Year Courses
  CSE141: "Computer Fundamentals",
  CSE142: "Computer Fundamentals Lab",
  CSE161: "Programming Language I (C)",
  CSE162: "Programming Language I Lab",
  CSE181: "Discrete Mathematics",
  ENG101: "Basic Composition",
  ENG102: "Intermediate Composition",
  ENG103: "Advanced English Skills",
  ENG105: "Public Speaking",
  MAT141: "Differential & Integral Calculus",
  MAT161: "Coordinate Geometry and Vector Analysis",
  PHY161: "Physics - I",
  PHY181: "Physics II",
  PHY182: "Physics II Lab",
  EEE181: "Electrical Circuits Design I",
  EEE182: "Electrical Circuits Design I Lab",

  // 2nd Year Courses
  CSE241: "Data Structures",
  CSE242: "Data Structures Lab",
  CSE261: "Numerical Methods",
  CSE263: "Digital Logic Design",
  CSE264: "Digital Logic Design Lab",
  CSE265: "Algorithm",
  CSE266: "Algorithm Lab",
  CSE281: "Introduction to Programming Language II (Java)",
  CSE282: "Introduction to Programming Language II (Java) Lab",
  EEE241: "Electronic Devices & Circuits I",
  EEE242: "Electronic Devices & Circuits I Lab",
  MAT241: "Complex Variables and Transforms",
  MAT261: "Linear Algebra and Matrices",
  STA281: "Statistical Methods & Probability",
  MGT281: "Introduction to Business & Management",
  ACT141: "Introduction to Accounting",
  ECO461: "Introduction to Economics",
  SOC341: "Engineering Ethics",

  // 3rd Year Courses
  CSE341: "Computer Networking",
  CSE342: "Computer Networking Lab",
  CSE343: "Computer Architecture",
  CSE345: "Information System Design & Software Engineering",
  CSE346: "Information System Design & Software Engineering Lab",
  CSE347: "Advanced Networking",
  CSE348: "Advanced Networking Lab",
  CSE349: "Mathematical Analysis for Computer Science",
  CSE351: "Advanced Java",
  CSE352: "Advanced Java Lab",
  CSE353: "Introduction to Data Mining",
  CSE355: "Image Processing",
  CSE356: "Image Processing Lab",
  CSE359: "Graph Theory",
  CSE361: "Operating Systems",
  CSE362: "Operating Systems Lab",
  CSE363: "Microprocessor Design & Assembly Language Programming",
  CSE364: "Microprocessor Design & Assembly Language Programming Lab",
  CSE365: "Artificial Intelligence",
  CSE375: "Advanced Algorithm",
  CSE376: "Advanced Algorithm Lab",
  CSE381: "Introduction to Embedded Systems",
  CSE382: "Introduction to Embedded Systems Lab",
  CSE383: "Database Design",
  CSE384: "Database Design Lab",

  // 4th Year Courses
  CSE437: "Compiler Design",
  CSE438: "Compiler Design Lab",
  CSE441: "Theory of Computing",
  CSE443: "Computer Graphics & Animation",
  CSE444: "Computer Graphics & Animation Lab",
  CSE445: "Smart Device App Development",
  CSE457: "Advanced Embedded Systems",
  CSE458: "Advanced Embedded Systems Lab",
  CSE459: "Research Methodology",
  CSE465: "Parallel and Distributed Computing",
  CSE466: "Parallel and Distributed Computing Lab",
  CSE467: "E-Commerce & E-Governance",
  CSE469: "Compiler Construction",
  CSE471: "Web and Internet Programming",
  CSE472: "Web and Internet Programming Lab",
  CSE473: "Software Development and Project Management",
  CSE474: "Software Development and Project Management Lab",
  CSE475: "Management Information System",
  CSE477: "Cloud Computing",
  CSE479: "Cryptography & Network Security",
  CSE489: "Project OR Internship",
  CSE498: "Project & Thesis I",
  CSE499: "Project & Thesis II",
  EEE425: "VLSI Design",
  EEE456: "VLSI Design Lab",

  // 4-Digit SEU Curriculum Codes
  CSE1101: "Introduction to Computer Systems",
  CSE1102: "Computer Fundamentals Lab",
  CSE1201: "Structured Programming",
  CSE1202: "Structured Programming Lab",
  CSE1301: "Discrete Mathematics",
  CSE2101: "Object Oriented Programming",
  CSE2102: "Object Oriented Programming Lab",
  CSE2103: "Data Structures",
  CSE2104: "Data Structures Lab",
  CSE2201: "Algorithms",
  CSE2202: "Algorithms Lab",
  CSE2203: "Digital Logic Design",
  CSE2204: "Digital Logic Design Lab",
  CSE2301: "Database Management Systems",
  CSE2302: "Database Management Systems Lab",
  CSE3101: "Theory of Computation",
  CSE3103: "Microprocessors & Microcontrollers",
  CSE3104: "Microprocessors Lab",
  CSE3201: "Operating Systems",
  CSE3202: "Operating Systems Lab",
  CSE3203: "Computer Networks",
  CSE3204: "Computer Networks Lab",
  CSE3301: "Software Engineering",
  CSE3302: "Software Engineering Lab",
  CSE3303: "Artificial Intelligence",
  CSE3304: "Artificial Intelligence Lab",
  CSE3305: "Computer Architecture & Organization",
  CSE4101: "Machine Learning",
  CSE4102: "Machine Learning Lab",
  CSE4103: "Computer Graphics",
  CSE4104: "Computer Graphics Lab",
  CSE4263: "Compiler Design",
  CSE4264: "Compiler Design Lab",
  CSE4265: "Digital Image Processing",
  CSE4266: "Digital Image Processing Lab",
  CSE4271: "Web and Internet Programming",
  CSE4272: "Web and Internet Programming Lab",
  CSE4273: "Software Development and Project Management",
  CSE4274: "Software Development and Project Management Lab",
  CSE4279: "Cryptography & Network Security",
  CSE4281: "Introduction to Embedded Systems",
  CSE4282: "Embedded Systems Lab",
  CSE4299: "Project & Thesis",

  // Batch 72+ OBE Curriculum Courses
  ETE281: "Communication Theory",
  ETE282: "Communication Lab",
  ETE399: "Digital Communication",
  ETE357: "Telecommunication Engineering",
  ETE358: "Telecommunication Engineering Lab",
  ETE451: "Digital Signal Processing",
  ETE452: "Digital Signal Processing Lab",
  CSE1100: "Computer Fundamentals",
  ELL1303: "Advanced English Skills",
  GED1111: "Principles of Accounting",
  MAT1103: "Differential & Integral Calculus",
  PHY1103: "Physics I",
  GED1123: "Bangladesh Studies",
  MAT1303: "Differential Equations and Transforms",
  PHY1211: "Physics II",
  PHY1212: "Physics II Lab",
  CSE1303: "Object Oriented Programming",
  CSE1304: "Object Oriented Programming Lab",
  CSE1307: "Discrete Mathematics",
  EEE1101: "Electrical Circuits I",
  EEE1102: "Electrical Circuits I Lab",
  MAT2121: "Linear Algebra and Vector Analysis",
  CSE2107: "Numerical Methods",
  EEE2305: "Electronic Devices and Circuits",
  EEE2306: "Electronic Devices and Circuits Lab",
  ELL2115: "Academic Writing and Presentation",
  GED3111: "Engineering Economics",
  STA3103: "Probability and Statistics",
  CSE2303: "Database Management System",
  CSE2304: "Database Management System Lab",
  CSE2305: "Computer Architecture",
  GED2311: "Professional Ethics for Society, Environment and Sustainability",
  GED3211: "Sustainable Development and Green Technology",
  CSE3205: "Data Communication",
  CSE3207: "Theory of Computing",
  GED2213: "Information System Management",
  CSE3102: "Microprocessors and Microcontrollers Lab",
  CSE3306: "Computer Networking and Security Lab",
  CSE3310: "Web Development Project Lab",
  CSE4111: "Machine Learning",
  CSE4112: "Machine Learning Lab",
  GED3311: "ICT Entrepreneurship and Commercialization",
  CSE4098: "Final Year Design Project-I",
  CSE4XXX: "Major Course",
  CSE4198: "Final Year Design Project-II",
  CSE4499: "Internship",
  CSE4298: "Final Year Design Project-III",
  CSE4161: "Human Computer Interaction",
  CSE4162: "Human Computer Interaction Lab",
  CSE4163: "Software Architecture and Design Patterns",
  CSE4164: "Software Architecture and Design Patterns Lab",
  CSE4165: "Software Testing and Quality Assurance",
  CSE4166: "Software Testing and Quality Assurance Lab",
  CSE4167: "Game Design and Development",
  CSE4168: "Game Design and Development Lab",
  CSE4169: "Software Requirement Engineering",
  CSE4170: "Software Requirement Engineering Lab",
  CSE4261: "Software Project Management",
  CSE4262: "Software Project Management Lab",
  CSE4211: "Digital Image Processing",
  CSE4212: "Digital Image Processing Lab",
  CSE4131: "Managing Risk in Information Security",
  CSE4132: "Managing Risk in Information Security Lab",
  CSE4133: "Digital Forensic",
  CSE4134: "Digital Forensic Lab",
  CSE4135: "Information Systems Audit and Assurance",
  CSE4136: "Information Systems Audit and Assurance Lab",
  CSE4137: "Web Application Security",
  CSE4138: "Web Application Security Lab",
  CSE4231: "Ethical Hacking",
  CSE4232: "Ethical Hacking Lab",
  CSE4233: "Cryptography and Network Security",
  CSE4234: "Cryptography and Network Security Lab",
  CSE4113: "Natural Language Processing",
  CSE4114: "Natural Language Processing Lab",
  CSE4117: "Introduction to Bioinformatics",
  CSE4118: "Introduction to Bioinformatics Lab",
  CSE4153: "Data Analytics",
  CSE4154: "Data Analytics Lab",
  CSE4155: "Big Data",
  CSE4156: "Big Data Lab",
  CSE4213: "Deep Learning",
  CSE4214: "Deep Learning Lab",
  CSE4171: "Advanced Networking",
  CSE4172: "Advanced Networking Lab",
  CSE4173: "Graph Theory",
  CSE4174: "Graph Theory Lab",
  CSE4177: "Wireless and Cellular Communication",
  CSE4178: "Wireless and Cellular Communication Lab",
  CSE4179: "Cloud Computing",
  CSE4180: "Cloud Computing Lab",
};

/**
 * Returns the authentic course title for a given code.
 * If fallbackTitle is provided and valid (not "CSE.", not empty, not just the code),
 * it uses fallbackTitle. Otherwise, it resolves from the official SEU dictionary.
 */
export function getSeuCourseTitle(code: string, fallbackTitle?: string): string {
  if (!code) return "Academic Course";
  const cleanCode = code.trim().toUpperCase();
  const baseCode = cleanCode.split(".")[0];

  // 1. Highest Priority: Authentic Official Southeast University (SEU) Dictionary
  if (SEU_OFFICIAL_COURSE_TITLES[cleanCode]) {
    return SEU_OFFICIAL_COURSE_TITLES[cleanCode];
  }
  if (SEU_OFFICIAL_COURSE_TITLES[baseCode]) {
    return SEU_OFFICIAL_COURSE_TITLES[baseCode];
  }

  // 2. Second Priority: Use fallbackTitle ONLY if it is genuine descriptive title
  // and NOT a department/code placeholder like "CSE.", "EEE.", "BBA.", "B.Sc", etc.
  if (fallbackTitle) {
    const trimmed = fallbackTitle.trim();
    const upper = trimmed.toUpperCase();
    const isDeptToken =
      upper.startsWith("CSE.") ||
      upper.startsWith("EEE.") ||
      upper.startsWith("BBA.") ||
      upper === "CSE" ||
      upper === "EEE" ||
      upper === "BBA" ||
      upper.startsWith("B.SC") ||
      upper.startsWith("DEPT") ||
      upper.startsWith("DEPARTMENT") ||
      upper === cleanCode ||
      upper === baseCode;

    if (!isDeptToken && trimmed.length >= 3) {
      return trimmed;
    }
  }

  return cleanCode;
}
