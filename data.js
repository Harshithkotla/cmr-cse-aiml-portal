// ============================================================
// CMR CSE (AI & ML) — FACULTY LEARNING PORTAL DATA
// This is the ONLY content/data file you need to update later.
//
// For learning materials, add items inside the faculty's
// "resources" array.
//
// Resource types:
//   video
//   note
//   ppt
//   assignment
//   question-bank
//   other
//
// Example:
//
// resources: [
//   {
//     type: 'video',
//     title: 'Machine Learning — Unit 1',
//     unit: 'Unit 1',
//     url: 'https://your-video-link-here'
//   },
//   {
//     type: 'note',
//     title: 'Machine Learning — Unit 1 Notes',
//     unit: 'Unit 1',
//     url: 'https://your-pdf-link-here'
//   }
// ]
// ============================================================


window.COURSE_DATA = {
  department: 'CSE (Artificial Intelligence & Machine Learning)',
  shortName: 'CSE AI & ML',
  college: 'CMR College of Engineering & Technology',
  campus: 'Kandlakoya, Medchal Road, Hyderabad - 501401',
  officialUrl: 'https://cmrcet.ac.in/cse-aiml/'
};


// ============================================================
// LEADERSHIP
// ============================================================

window.LEADERSHIP = [
  {
    id: 'principal',
    role: 'Principal',
    name: 'Dr. K. Srinivasa Rao',
    qualification: 'B.Tech, M.Tech, Ph.D',
    image: 'https://cmrcet.ac.in/wp-content/uploads/2026/09/Principal2.png',
    bio: 'Dr. K. Srinivasa Rao is a distinguished academic leader with over 26 years of experience in higher education, research and institutional administration. He holds a Ph.D. in Computer Science & Engineering from Anna University, Chennai, and has rich expertise in Artificial Intelligence, Machine Learning, Data Science and Natural Language Processing.'
  },

  {
    id: 'dean-academics',
    role: 'Dean Academics',
    name: 'Dr. S. Kirubakaran',
    qualification: 'Ph.D., M.E., B.E. — Computer Science & Engineering',
    image: 'https://cmrcet.ac.in/wp-content/uploads/2026/09/Dr.S.Kirubakaran.png',
    bio: 'Dr. S. Kirubakaran serves as the Dean (Academic) at the institute level and as a Professor in the Department of Computer Science and Engineering (Artificial Intelligence & Machine Learning) at CMR College of Engineering & Technology, Hyderabad. He has 20 years of teaching experience and 10 years of research experience. He obtained his Ph.D. in Information and Communication Engineering from Anna University, Chennai, in 2013, and has made significant contributions through research publications, academic supervision, books, patents and professional service.'
  },

  {
    id: 'hod',
    role: 'Head of Department — CSE AI & ML',
    name: 'Dr. G. Sharada',
    qualification: 'M.Tech, Ph.D — Computer Science & Engineering',
    image: 'https://cmrcet.ac.in/wp-content/uploads/2026/09/G.sharada.png',
    bio: 'Dr. G. Sharada is Professor and Head of the Department of CSE-AIML at CMRCET, Hyderabad. Her research interests include Artificial Intelligence and Software Engineering. She has guided B.Tech and M.Tech projects, supervises Ph.D. scholars and has publications, conference presentations, textbook contributions and patent contributions to her credit.'
  }
];


// ============================================================
// SUBJECTS / SPECIALIZATIONS
// These are temporary until you provide the exact subjects.
// ============================================================

const subjects = [
  'Artificial Intelligence',
  'Machine Learning',
  'Data Science',
  'Deep Learning',
  'Computer Networks',
  'Operating Systems',
  'Data Structures',
  'Cloud Computing',
  'Python Programming',
  'Database Management Systems',
  'Software Engineering',
  'Natural Language Processing'
];


// ============================================================
// HELPER FOR RESOURCES
// ============================================================

function resource(type, title, unit, url) {
  return {
    type,
    title,
    unit: unit || '',
    url
  };
}


// ============================================================
// FACULTY ROSTER
// ============================================================

const rawFaculty = [

  ['Dr.G.Sharada', 'Associate Professor & HOD', '—', 'https://cmrcet.ac.in/wp-content/uploads/2026/09/G.sharada.png'],

  ['Dr.S.Kirubakaran', 'Professor', '0723-170206-142206', 'https://cmrcet.ac.in/wp-content/uploads/2026/09/Dr.S.Kirubakaran.png'],

  ['Dr.T.Bhaskar', 'Associate Professor', '8999-210706-160423', 'https://cmrcet.ac.in/wp-content/uploads/2026/09/Dr.T.-Bhaskar.png'],

  ['Dr.Venkateswarlu Naik Banavathu', 'Associate Professor', '4017-150408-133755', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/Dr.Naik_.png'],

  ['Dr.M.Sambasivudu', 'Associate Professor', '88150407-152004', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/sambhashivudu.png'],

  ['Mr. B Suresh Ram', 'Associate Professor', '6053-150409-160045', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/sureshram.png'],

  ['Dr.Y.Ambica', 'Associate Professor', '3665-150416-130858', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/ambica.png'],

  ['Dr.A.Shiva Kumar', 'Assistant Professor', '1423-150425-160847', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/shiva-ALURI-SHIVA-KUMAR-CSE-ASSISTANT-PROFESSOR.jpeg'],

  ['Dr.Anil Kumar', 'Assistant Professor', '8963-150416-154650', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/J-anil-kumar.png'],

  ['Dr.R.Bhargav Ram', 'Assistant Professor', '7446-220705-152334', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/bhargav-ram-Dr-R-Bhargav-Ram-Asst.ProfECE.jpg'],

  ['Dr.Md.Mohammad shareef', 'Assistant Professor', '4160-20110-9154740', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/Dr.Md_.Mohammad-shareef.png'],

  ['Mr.K.Sudhakar Reddy', 'Assistant Professor', '5632-160303-171730', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/sudhakarreddy.jpeg'],

  ['Ms.V.Manga', 'Assistant Professor', '6100-170106-161341', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/v.manga_.png'],

  ['Mr.M.Saikiran', 'Assistant Professor', '6502-171204-145354', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/M.SaiKiran.png'],

  ['Ms.G.Tulasi Reddy', 'Assistant Professor', '9032-210702-134429', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/Tulasi.png'],

  ['Mr.D.Ranadeep Reddy', 'Assistant Professor', '2554-221214-094949', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/D_Randeep-Reddy.png'],

  ['Ms.B.Sujani', 'Assistant Professor', '01150406-173248', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/Sujani.png'],

  ['Ms.SanaAfreen', 'Assistant Professor', '9993-230413-122128', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/Ms.Sana-Afreena.png'],

  ['Mr.Y.Mahendra Reddy', 'Assistant Professor', '7539-230413-123537', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/Y-MAHENDRA-scaled.jpeg'],

  ['Ms.K.Navaneetha', 'Assistant Professor', '9807-201123-135245', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/Ms.K.Navaneetha.png'],

  ['Ms.A.Samatha', 'Assistant Professor', '0969-230413-174914', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/Ms.A.Samatha.png'],

  ['Ms.A.Himabindu', 'Assistant Professor', '8143-230616-132802', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/Ms.A.Himabindu.png'],

 
  ['Ms.D.Madhavi', 'Assistant Professor', '2069-231012-153445', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/Ms.A.Himabinduu.png'],

  ['Ms.K.Prashanthi', 'Assistant Professor', '4066-240208-115837', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/Ms.K.Prashanthi.png'],

  ['Mr.J.Gangadhar', 'Assistant Professor', '4984-240205-101014', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/Formal-Passport-Portrait-in-Suit.png'],

  ['Ms.T.Manisha', 'Assistant Professor', '8697-240205-105914', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image28-300x186.jpeg'],

  ['Mr.D.Dhanunjay', 'M.Tech Programmers', '7753-2402-0718-1354', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image32-300x138.jpeg'],

  ['Mr.S.Shekar Reddy', 'Assistant Professor', '5831-170106-151214', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image20.jpeg'],

  ['Ms.Akula Spandana', 'Assistant Professor', '6100-180419-004837', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image19.jpeg'],

  ['Mrs.M.Anitha', 'Assistant Professor', '2818-240214-141910', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image21.jpeg'],

  ['Mr. K.P. Senthil', 'Assistant Professor', '1621-240904-221651', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image29.jpeg'],

  ['Mr.P.Devendra Babu', 'Assistant Professor', '86150406-130436', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image10-300x201.jpeg'],

  ['Mrs.CH.Priyanka', 'Assistant Professor', '9894-161228-100126', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image8.jpeg'],

  ['Ms.Y.Sri Hemalatha', 'Assistant Professor', '6504-240205-123250', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image23.jpeg'],

  ['Ms.Kumari Anjali', 'Assistant Professor', '7294-230413-142915', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image26.jpeg'],

  ['Mr.D.Parvateeswara Rao', 'Assistant Professor', '9280-150407-230810', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image7.jpeg'],

  ['Mr.Cholleti Sai Krishna', 'Assistant Professor', '3269-250122-114938', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image42.jpeg'],

  ['Mrs.Sakina Hazrat Sayyed', 'Assistant Professor', '9552-230606-174240', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image41.jpeg'],

  ['Ms.N.Akhilandeshwari', 'Assistant Professor', '6842-200228-152929', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image43.jpeg'],

  ['Ms.Ruquia Taha Khatoon', 'Assistant Professor', '0223-230406-102721', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image44.jpeg'],

  ['Mr.G.Mallikarjun', 'Assistant Professor', '7563-170521-125153', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image45.jpeg'],

  ['Ms.Aadya Ranjan', 'Assistant Professor', '5139-250528-125352', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image47.jpeg'],

  ['Mrs.Racha Nandini', 'M.Tech Programmers', '9306-160316-143433', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image52.jpeg'],

  ['Mrs.P.R.Prathyusha', 'Assistant Professor', '2628-230413-133636', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/Prathyusha.png'],

  ['Mrs.Manjula', 'Assistant Professor', '5748-230413-140423', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image46-242x300.jpeg'],

  ['Mrs.R.Nikhitha', 'Assistant Professor', '5089-250218-095100', 'https://cmrcet.ac.in/wp-content/uploads/2026/01/image49.jpeg'],

  ['Mrs.J.Spandana', 'Assistant Professor', '4671-150425-162629', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/J_Spandana.png'],

  ['Ms.Syed Nurja', 'Assistant Professor', '3366-230413-120437', 'https://cmrcet.ac.in/wp-content/uploads/2026/10/nurja.png'],

  ['Ms.Ch.Latha', 'Assistant Professor', '—', 'https://cmrcet.ac.in/wp-content/uploads/2026/09/blank.jpg'],

  ['Ms.Pooja Chitram', 'Assistant Professor', '—', 'https://cmrcet.ac.in/wp-content/uploads/2026/09/blank.jpg'],

  ['Mr.P.Vijaya Raghavulu', 'Assistant Professor', '—', 'https://cmrcet.ac.in/wp-content/uploads/2026/09/blank.jpg'],

  ['Ms.G.Shruthi', 'Assistant Professor', '—', 'https://cmrcet.ac.in/wp-content/uploads/2026/09/blank.jpg'],

  ['Mr.Bala Veeravatnam', 'Assistant Professor', '—', 'https://cmrcet.ac.in/wp-content/uploads/2026/09/blank.jpg'],

  ['Mr.S.Shekar', 'Assistant Professor', '—', 'https://cmrcet.ac.in/wp-content/uploads/2026/09/blank.jpg'],

  ['Ms.G.Akshitha', 'Assistant Professor', '—', 'https://cmrcet.ac.in/wp-content/uploads/2026/09/blank.jpg']
];


// ============================================================
// CONVERT ROSTER INTO WEBSITE DATA
// ============================================================

function initials(name) {
  return name
    .replace(/^(dr\.|mr\.|mrs\.|ms\.)\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase();
}


window.FACULTY = rawFaculty.map((row, index) => ({

  id: `faculty-${index + 1}`,

  name: row[0],

  designation: row[1],

  jntuId: row[2],

  // Qualification will be replaced with the exact official
  // qualification when you provide/finalize it.
  qualification: '',

  // Temporary subject until exact subject allocation is finalized.
  subject: subjects[index % subjects.length],

  // Temporary specialization until exact specialization is finalized.
  specialization: subjects[(index + 3) % subjects.length],

  image: row[3],

  initials: initials(row[0]),

  bio: `${row[0]} is a member of the CSE AI & ML academic team at CMR College of Engineering & Technology. This profile is structured to host recorded lectures, e-notes, slides, assignments and other department learning resources.`,



  resources: []

}));

