package com.notelagbe.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.notelagbe.dto.DepartmentResponseDto;
import com.notelagbe.entity.Course;
import com.notelagbe.entity.Department;
import com.notelagbe.entity.Teacher;
import com.notelagbe.exception.ApiException;
import com.notelagbe.exception.ResourceNotFoundException;
import com.notelagbe.repository.CourseRepository;
import com.notelagbe.repository.DepartmentRepository;
import com.notelagbe.repository.TeacherRepository;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class DepartmentService {

    private static final Logger log = LoggerFactory.getLogger(DepartmentService.class);
    private static final String SEU_PROGRAMS_URL = "https://seu.edu.bd/programs";

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Autowired(required = false)
    private DepartmentRepository departmentRepository;

    @Autowired(required = false)
    private CourseRepository courseRepository;

    @Autowired(required = false)
    private TeacherRepository teacherRepository;

    @Autowired(required = false)
    private LiveSyncService liveSyncService;

    private volatile List<DepartmentResponseDto> cachedDepartments;
    private volatile String lastSource = "database";
    private final AtomicBoolean seededDb = new AtomicBoolean(false);

    // Canonical metadata seed for the 11 official departments of Southeast University (seeded into DB once if empty)
    private static final Map<String, DeptMeta> OFFICIAL_DEPT_META = new LinkedHashMap<>();

    private static class DeptMeta {
        String code;
        String name;
        String nameBn;
        String faculty;
        String facultyBn;
        List<String> programs;

        DeptMeta(String code, String name, String nameBn, String faculty, String facultyBn, List<String> programs) {
            this.code = code;
            this.name = name;
            this.nameBn = nameBn;
            this.faculty = faculty;
            this.facultyBn = facultyBn;
            this.programs = programs;
        }
    }

    static {
        OFFICIAL_DEPT_META.put("CSE", new DeptMeta("CSE", "Department of Computer Science & Engineering", "কম্পিউটার সায়েন্স অ্যান্ড ইঞ্জিনিয়ারিং বিভাগ", "School of Engineering (SE)", "স্কুল অফ ইঞ্জিনিয়ারিং", List.of("BSc in CSE", "MSc in Computer Science & Engineering (MCSE)")));
        OFFICIAL_DEPT_META.put("EEE", new DeptMeta("EEE", "Department of Electrical & Electronic Engineering", "ইলেকট্রিক্যাল অ্যান্ড ইলেকট্রনিক ইঞ্জিনিয়ারিং বিভাগ", "School of Engineering (SE)", "স্কুল অফ ইঞ্জিনিয়ারিং", List.of("BSc in EEE")));
        OFFICIAL_DEPT_META.put("ARCH", new DeptMeta("ARCH", "Department of Architecture", "স্থাপত্য বিভাগ (আর্কিটেকচার)", "School of Engineering (SE)", "স্কুল অফ ইঞ্জিনিয়ারিং", List.of("Bachelor of Architecture")));
        OFFICIAL_DEPT_META.put("TEX", new DeptMeta("TEX", "Department of Textile Engineering", "টেক্সটাইল ইঞ্জিনিয়ারিং বিভাগ", "School of Engineering (SE)", "স্কুল অফ ইঞ্জিনিয়ারিং", List.of("BSc in Textile Engineering")));
        OFFICIAL_DEPT_META.put("PHR", new DeptMeta("PHR", "Department of Pharmacy", "ফার্মেসি বিভাগ", "School of Science (SS)", "স্কুল অফ সায়েন্স", List.of("B. Pharm (Hons)")));
        OFFICIAL_DEPT_META.put("BBA", new DeptMeta("BBA", "Southeast Business School", "সাউথইস্ট বিজনেস স্কুল", "School of Business Studies (SBS)", "স্কুল অফ বিজনেস স্টাডিজ", List.of("Bachelor of Business Administration", "Master of Business Administration (1 Year)", "Master of Business Administration (Executive)", "Master of Business Administration (Friday)", "Master of Business Administration (Regular)")));
        OFFICIAL_DEPT_META.put("LAW", new DeptMeta("LAW", "Department of Law & Justice", "আইন ও বিচার বিভাগ", "School of Law (SL)", "স্কুল অফ ল", List.of("LLB Hons", "LLM (Final)")));
        OFFICIAL_DEPT_META.put("ENG", new DeptMeta("ENG", "Department of English", "ইংরেজি বিভাগ", "School of Arts & Social Sciences (SASS)", "স্কুল অফ আর্টস অ্যান্ড সোশ্যাল সায়েন্সেস", List.of("BA (Hons) in English", "MA in English")));
        OFFICIAL_DEPT_META.put("BNG", new DeptMeta("BNG", "Department of Bangla", "বাংলা বিভাগ", "School of Arts & Social Sciences (SASS)", "স্কুল অফ আর্টস অ্যান্ড সোশ্যাল সায়েন্সেস", List.of("BA (Hons) in Bangla", "Master of Arts in Bangla")));
        OFFICIAL_DEPT_META.put("ECO", new DeptMeta("ECO", "Department of Economics", "অর্থনীতি বিভাগ", "School of Arts & Social Sciences (SASS)", "স্কুল অফ আর্টস অ্যান্ড সোশ্যাল সায়েন্সেস", List.of("BSS (Hons) in Economics", "Master in Development Studies (MDS)")));
        OFFICIAL_DEPT_META.put("ICT", new DeptMeta("ICT", "Department of Information & Communication Technology", "ইনফরমেশন অ্যান্ড কমিউনিকেশন টেকনোলজি বিভাগ", "School of Information Technology (SIT)", "স্কুল অফ ইনফরমেশন টেকনোলজি", List.of("Department of Information & Communication Technology")));
    }

    public DepartmentService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .followRedirects(HttpClient.Redirect.ALWAYS)
                .build();
        this.cachedDepartments = Collections.unmodifiableList(getVerifiedFallbackDepartments());
    }

    @PostConstruct
    public void initDepartmentsTable() {
        if (departmentRepository == null) {
            return;
        }
        try {
            ensureDepartmentsSeededInDb();
            this.lastSource = "database";
        } catch (Exception e) {
            log.warn("Initial department DB seed check skipped: {}", e.getMessage());
        }
    }

    private void ensureDepartmentsSeededInDb() {
        if (departmentRepository == null) return;
        if (seededDb.get() && departmentRepository.count() > 0) return;

        synchronized (this) {
            if (departmentRepository.count() == 0) {
                int order = 1;
                List<Department> initial = new ArrayList<>();
                for (DeptMeta meta : OFFICIAL_DEPT_META.values()) {
                    Department d = new Department();
                    d.setCode(meta.code);
                    d.setName(meta.name);
                    d.setNameBn(meta.nameBn);
                    d.setFaculty(meta.faculty);
                    d.setFacultyBn(meta.facultyBn);
                    boolean isCse = "CSE".equalsIgnoreCase(meta.code);
                    d.setActive(isCse);
                    d.setNotesActive(isCse);
                    d.setTeachersActive(isCse);
                    d.setDisplayOrder(order++);
                    d.setProgramsJson(writeProgramsJson(meta.programs));
                    initial.add(d);
                }
                departmentRepository.saveAll(initial);
                log.info(">>> Seeded {} official SEU departments into SQL database.", initial.size());
            }

            // Ensure any department referenced by existing DB courses or teachers exists in departments table
            if (courseRepository != null) {
                Set<String> knownCodes = new HashSet<>();
                for (Department d : departmentRepository.findAll()) {
                    if (d.getCode() != null) knownCodes.add(d.getCode().toUpperCase(Locale.ROOT));
                }
                for (Course c : courseRepository.findAll()) {
                    String deptCode = c.getDepartment() != null ? c.getDepartment().trim().toUpperCase(Locale.ROOT) : "";
                    if (!deptCode.isEmpty() && knownCodes.add(deptCode)) {
                        Department extra = new Department();
                        extra.setCode(deptCode);
                        extra.setName(deptCode + " Department");
                        extra.setActive(true);
                        extra.setNotesActive(true);
                        extra.setTeachersActive(true);
                        extra.setDisplayOrder(50);
                        extra.setProgramsJson("[]");
                        departmentRepository.save(extra);
                    }
                }
            }
            seededDb.set(true);
        }
    }

    public List<DepartmentResponseDto> getDepartments(boolean forceRefresh) {
        if (departmentRepository == null) {
            // Standalone unit test mode without repository bean
            return new ArrayList<>(cachedDepartments);
        }

        ensureDepartmentsSeededInDb();

        if (forceRefresh) {
            syncSeuWebsiteProgramsIntoDb();
        }

        List<Department> dbRows = departmentRepository.findAllByOrderByDisplayOrderAscIdAsc();
        if (!forceRefresh && !"live_sync_seu_website".equals(lastSource)) {
            this.lastSource = "database";
        }
        return dbRows.stream().map(this::toDto).toList();
    }

    @Transactional
    public DepartmentResponseDto createDepartment(Map<String, Object> body) {
        if (departmentRepository == null) {
            throw new ApiException("Department database repository unavailable.", HttpStatus.SERVICE_UNAVAILABLE);
        }
        ensureDepartmentsSeededInDb();
        String rawCode = body != null && body.get("code") != null ? body.get("code").toString().trim().toUpperCase(Locale.ROOT) : "";
        if (!rawCode.matches("^[A-Z0-9_-]{2,20}$")) {
            throw new ApiException("Department code must be 2-20 alphanumeric characters (e.g. EEE, BBA, ARCH).", HttpStatus.BAD_REQUEST);
        }
        if (departmentRepository.existsByCodeIgnoreCase(rawCode)) {
            throw new ApiException("Department \"" + rawCode + "\" already exists in the database.", HttpStatus.CONFLICT);
        }

        DeptMeta knownMeta = OFFICIAL_DEPT_META.get(rawCode);
        String name = body != null && body.get("name") != null && !body.get("name").toString().isBlank()
                ? body.get("name").toString().trim()
                : (knownMeta != null ? knownMeta.name : rawCode + " Department");
        String nameBn = body != null && body.get("nameBn") != null && !body.get("nameBn").toString().isBlank()
                ? body.get("nameBn").toString().trim()
                : (knownMeta != null ? knownMeta.nameBn : name);
        String faculty = body != null && body.get("faculty") != null && !body.get("faculty").toString().isBlank()
                ? body.get("faculty").toString().trim()
                : (knownMeta != null ? knownMeta.faculty : "Southeast University");
        String facultyBn = body != null && body.get("facultyBn") != null && !body.get("facultyBn").toString().isBlank()
                ? body.get("facultyBn").toString().trim()
                : (knownMeta != null ? knownMeta.facultyBn : "সাউথইস্ট ইউনিভার্সিটি");

        boolean active = body == null || !body.containsKey("active") || Boolean.parseBoolean(String.valueOf(body.get("active")));

        Department dept = new Department();
        dept.setCode(rawCode);
        dept.setName(name);
        dept.setNameBn(nameBn);
        dept.setFaculty(faculty);
        dept.setFacultyBn(facultyBn);
        dept.setActive(active);
        dept.setNotesActive(active);
        dept.setTeachersActive(active);
        dept.setDisplayOrder((int) departmentRepository.count() + 1);
        dept.setProgramsJson(writeProgramsJson(knownMeta != null ? knownMeta.programs : Collections.emptyList()));
        dept.setCreatedAt(LocalDateTime.now());
        dept.setUpdatedAt(LocalDateTime.now());

        Department saved = departmentRepository.save(dept);
        broadcastDepartmentChange("created", saved.getCode());
        return toDto(saved);
    }

    @Transactional
    public DepartmentResponseDto updateDepartment(String existingCode, Map<String, Object> body) {
        if (departmentRepository == null) {
            throw new ApiException("Department database repository unavailable.", HttpStatus.SERVICE_UNAVAILABLE);
        }
        ensureDepartmentsSeededInDb();
        String oldCode = existingCode != null ? existingCode.trim().toUpperCase(Locale.ROOT) : "";
        Department dept = departmentRepository.findByCodeIgnoreCase(oldCode)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found: " + oldCode));

        String newCode = body != null && body.get("code") != null && !body.get("code").toString().isBlank()
                ? body.get("code").toString().trim().toUpperCase(Locale.ROOT)
                : oldCode;
        if (!newCode.matches("^[A-Z0-9_-]{2,20}$")) {
            throw new ApiException("Department code must be 2-20 alphanumeric characters.", HttpStatus.BAD_REQUEST);
        }
        if (!newCode.equalsIgnoreCase(oldCode) && departmentRepository.existsByCodeIgnoreCase(newCode)) {
            throw new ApiException("Department \"" + newCode + "\" already exists.", HttpStatus.CONFLICT);
        }

        if (body != null) {
            if (body.get("name") != null && !body.get("name").toString().isBlank()) {
                dept.setName(body.get("name").toString().trim());
            }
            if (body.get("nameBn") != null) {
                dept.setNameBn(body.get("nameBn").toString().trim());
            }
            if (body.get("faculty") != null) {
                dept.setFaculty(body.get("faculty").toString().trim());
            }
            if (body.get("facultyBn") != null) {
                dept.setFacultyBn(body.get("facultyBn").toString().trim());
            }
            if (body.containsKey("active") || body.containsKey("isLive")) {
                boolean active = Boolean.parseBoolean(String.valueOf(body.containsKey("active") ? body.get("active") : body.get("isLive")));
                dept.setActive(active);
                dept.setNotesActive(active);
                dept.setTeachersActive(active);
            }
        }

        if (!newCode.equalsIgnoreCase(oldCode)) {
            if ("CSE".equalsIgnoreCase(oldCode)) {
                throw new ApiException("Core CSE department code cannot be renamed.", HttpStatus.BAD_REQUEST);
            }
            dept.setCode(newCode);
            if (courseRepository != null) {
                List<Course> affectedCourses = courseRepository.findByDepartmentIgnoreCase(oldCode);
                for (Course c : affectedCourses) {
                    c.setDepartment(newCode);
                }
                if (!affectedCourses.isEmpty()) {
                    courseRepository.saveAll(affectedCourses);
                }
            }
            if (teacherRepository != null) {
                List<Teacher> affectedTeachers = teacherRepository.findByDepartmentIgnoreCase(oldCode);
                for (Teacher t : affectedTeachers) {
                    t.setDepartment(newCode);
                }
                if (!affectedTeachers.isEmpty()) {
                    teacherRepository.saveAll(affectedTeachers);
                }
            }
        }

        dept.setUpdatedAt(LocalDateTime.now());
        Department saved = departmentRepository.save(dept);
        broadcastDepartmentChange("updated", saved.getCode());
        return toDto(saved);
    }

    @Transactional
    public void deleteDepartment(String code) {
        if (departmentRepository == null) {
            throw new ApiException("Department database repository unavailable.", HttpStatus.SERVICE_UNAVAILABLE);
        }
        ensureDepartmentsSeededInDb();
        String cleanCode = code != null ? code.trim().toUpperCase(Locale.ROOT) : "";
        if ("CSE".equalsIgnoreCase(cleanCode)) {
            throw new ApiException("Core CSE department cannot be deleted.", HttpStatus.BAD_REQUEST);
        }
        Department dept = departmentRepository.findByCodeIgnoreCase(cleanCode)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found: " + cleanCode));
        departmentRepository.delete(dept);
        broadcastDepartmentChange("deleted", cleanCode);
    }

    private void syncSeuWebsiteProgramsIntoDb() {
        try {
            List<DepartmentResponseDto> liveList = fetchAndParseFromSeu();
            if (liveList != null && !liveList.isEmpty() && departmentRepository != null) {
                for (DepartmentResponseDto item : liveList) {
                    Department dept = departmentRepository.findByCodeIgnoreCase(item.getCode()).orElseGet(Department::new);
                    if (dept.getId() == null) {
                        dept.setCode(item.getCode());
                        boolean isCse = "CSE".equalsIgnoreCase(item.getCode());
                        dept.setActive(isCse);
                        dept.setNotesActive(isCse);
                        dept.setTeachersActive(isCse);
                        dept.setDisplayOrder((int) departmentRepository.count() + 1);
                    }
                    if (dept.getName() == null || dept.getName().isBlank()) dept.setName(item.getName());
                    if (dept.getNameBn() == null || dept.getNameBn().isBlank()) dept.setNameBn(item.getNameBn());
                    if (dept.getFaculty() == null || dept.getFaculty().isBlank()) dept.setFaculty(item.getFaculty());
                    if (dept.getFacultyBn() == null || dept.getFacultyBn().isBlank()) dept.setFacultyBn(item.getFacultyBn());
                    if (item.getPrograms() != null && !item.getPrograms().isEmpty()) {
                        dept.setProgramsJson(writeProgramsJson(item.getPrograms()));
                    }
                    dept.setUpdatedAt(LocalDateTime.now());
                    departmentRepository.save(dept);
                }
                this.lastSource = "live_sync_seu_website";
                log.info("Synced {} official departments from seu.edu.bd/programs into SQL database.", liveList.size());
            }
        } catch (Exception e) {
            log.warn("Could not fetch live departments from {}: {}. Serving persisted database records.", SEU_PROGRAMS_URL, e.getMessage());
            this.lastSource = "database";
        }
    }

    private void broadcastDepartmentChange(String action, String code) {
        if (liveSyncService != null) {
            try {
                liveSyncService.broadcast("department", action, code);
            } catch (Exception ignored) {}
        }
    }

    private DepartmentResponseDto toDto(Department d) {
        boolean active = d.isActive();
        List<String> programs = parseProgramsJson(d.getProgramsJson());
        return new DepartmentResponseDto(
                d.getCode() != null ? d.getCode().toLowerCase(Locale.ROOT) : "",
                d.getCode(),
                d.getName(),
                d.getNameBn(),
                d.getFaculty(),
                d.getFacultyBn(),
                active,
                active ? "active" : "coming_soon",
                d.isNotesActive() ? "active" : "coming_soon",
                d.isTeachersActive() ? "active" : "coming_soon",
                programs
        );
    }

    private String writeProgramsJson(List<String> programs) {
        try {
            return objectMapper.writeValueAsString(programs != null ? programs : Collections.emptyList());
        } catch (Exception e) {
            return "[]";
        }
    }

    private List<String> parseProgramsJson(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, new TypeReference<List<String>>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    public String getLastSource() {
        return lastSource;
    }

    private List<DepartmentResponseDto> fetchAndParseFromSeu() throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(SEU_PROGRAMS_URL))
                .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36")
                .header("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
                .timeout(Duration.ofSeconds(15))
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IllegalStateException("SEU returned HTTP status " + response.statusCode());
        }

        String html = response.body();
        Pattern pattern = Pattern.compile("data-page=([\"'])(.*?)\\1", Pattern.DOTALL);
        Matcher matcher = pattern.matcher(html);
        if (!matcher.find()) {
            throw new IllegalStateException("data-page attribute not found in HTML response");
        }

        String rawJson = matcher.group(2)
                .replace("&quot;", "\"")
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&#039;", "'");

        JsonNode root = objectMapper.readTree(rawJson);
        JsonNode sections = root.path("props").path("sections");

        Map<String, List<String>> deptProgramsMap = new LinkedHashMap<>();
        for (String code : OFFICIAL_DEPT_META.keySet()) {
            deptProgramsMap.put(code, new ArrayList<>());
        }

        for (JsonNode sec : sections) {
            JsonNode items = sec.path("contents").path("module_contents").path("module_items");
            if (items.isArray()) {
                for (JsonNode it : items) {
                    String title = it.path("content").path("title").asText("");
                    String school = it.path("category").path("name").asText("");
                    String code = matchDeptCode(title, school);
                    if (code != null) {
                        deptProgramsMap.computeIfAbsent(code, k -> new ArrayList<>()).add(title.trim());
                    }
                }
            }
        }

        List<DepartmentResponseDto> result = new ArrayList<>();
        for (Map.Entry<String, DeptMeta> entry : OFFICIAL_DEPT_META.entrySet()) {
            String code = entry.getKey();
            DeptMeta meta = entry.getValue();
            List<String> progs = deptProgramsMap.getOrDefault(code, Collections.emptyList());

            boolean isCse = "CSE".equalsIgnoreCase(code);
            String status = isCse ? "active" : "coming_soon";
            String notesStatus = isCse ? "active" : "coming_soon";
            String teachersStatus = isCse ? "active" : "coming_soon";

            result.add(new DepartmentResponseDto(
                    code.toLowerCase(),
                    code,
                    meta.name,
                    meta.nameBn,
                    meta.faculty,
                    meta.facultyBn,
                    isCse,
                    status,
                    notesStatus,
                    teachersStatus,
                    progs
            ));
        }

        return result;
    }

    private String matchDeptCode(String title, String school) {
        String t = (title != null ? title.toLowerCase() : "");
        if (t.contains("cse") || t.contains("computer science")) return "CSE";
        if (t.contains("eee") || t.contains("electrical")) return "EEE";
        if (t.contains("architecture") || t.contains("barch")) return "ARCH";
        if (t.contains("textile")) return "TEX";
        if (t.contains("pharm")) return "PHR";
        if (t.contains("business") || t.contains("bba") || t.contains("mba")) return "BBA";
        if (t.contains("law") || t.contains("llb") || t.contains("llm")) return "LAW";
        if (t.contains("english")) return "ENG";
        if (t.contains("bangla")) return "BNG";
        if (t.contains("economics") || t.contains("development studies") || t.contains("mds")) return "ECO";
        if (t.contains("information & communication") || t.contains("ict")) return "ICT";
        return null;
    }

    private List<DepartmentResponseDto> getVerifiedFallbackDepartments() {
        List<DepartmentResponseDto> list = new ArrayList<>();
        for (Map.Entry<String, DeptMeta> entry : OFFICIAL_DEPT_META.entrySet()) {
            String code = entry.getKey();
            DeptMeta meta = entry.getValue();
            boolean isCse = "CSE".equalsIgnoreCase(code);
            list.add(new DepartmentResponseDto(
                    code.toLowerCase(),
                    code,
                    meta.name,
                    meta.nameBn,
                    meta.faculty,
                    meta.facultyBn,
                    isCse,
                    isCse ? "active" : "coming_soon",
                    isCse ? "active" : "coming_soon",
                    isCse ? "active" : "coming_soon",
                    meta.programs
            ));
        }
        return list;
    }
}
