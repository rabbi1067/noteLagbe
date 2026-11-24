package com.notelagbe.entity;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

@Converter(autoApply = true)
public class RoleConverter implements AttributeConverter<Role, String> {

    @Override
    public String convertToDatabaseColumn(Role role) {
        return role != null ? role.name() : Role.ROLE_STUDENT.name();
    }

    @Override
    public Role convertToEntityAttribute(String dbData) {
        if (dbData == null || dbData.trim().isEmpty()) {
            return Role.ROLE_STUDENT;
        }
        String clean = dbData.trim().toUpperCase();
        try {
            return Role.valueOf(clean);
        } catch (IllegalArgumentException e) {
            if (clean.equals("SUPER_ADMIN") || clean.equals("SUPERADMIN")) return Role.ROLE_SUPER_ADMIN;
            if (clean.equals("ADMIN")) return Role.ROLE_ADMIN;
            if (clean.equals("MANAGER")) return Role.ROLE_MANAGER;
            if (clean.equals("STUDENT")) return Role.ROLE_STUDENT;
            return Role.ROLE_STUDENT;
        }
    }
}
