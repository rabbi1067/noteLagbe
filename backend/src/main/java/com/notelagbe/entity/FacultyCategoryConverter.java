package com.notelagbe.entity;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

@Converter(autoApply = true)
public class FacultyCategoryConverter implements AttributeConverter<FacultyCategory, String> {

    @Override
    public String convertToDatabaseColumn(FacultyCategory attribute) {
        return attribute != null ? attribute.name() : FacultyCategory.FULL_TIME_FACULTY.name();
    }

    @Override
    public FacultyCategory convertToEntityAttribute(String dbData) {
        if (dbData == null || dbData.trim().isEmpty()) {
            return FacultyCategory.FULL_TIME_FACULTY;
        }
        String clean = dbData.trim().toUpperCase().replace("-", "_").replace(" ", "_");
        try {
            return FacultyCategory.valueOf(clean);
        } catch (IllegalArgumentException e) {
            if (clean.contains("ADJUNCT") || clean.contains("PART")) {
                return FacultyCategory.ADJUNCT_FACULTY;
            }
            if (clean.contains("OFFICER") || clean.contains("STAFF")) {
                return FacultyCategory.OFFICERS_AND_STAFF;
            }
            return FacultyCategory.FULL_TIME_FACULTY;
        }
    }
}
