"use client";

import React, { useState } from "react";

export type FacultyGender = "male" | "female";

/**
 * Intelligent gender detection for Bangladeshi & international faculty members
 * based on honorifics, prefixes, and common given/family names.
 */
export function detectFacultyGender(name?: string, designation?: string): FacultyGender {
  if (!name) return "male";

  const lower = name.toLowerCase().trim();
  const words = lower.split(/[\s.,_()\[\]-]+/).filter(Boolean);

  // 1. Explicit Female Honorifics & Prefixes
  const femaleHonorifics = [
    "ms",
    "mrs",
    "miss",
    "mst",
    "begum",
    "khatun",
    "akter",
    "aktar",
    "sultana",
    "binte",
    "lady",
    "madam",
  ];
  if (words.some((w) => femaleHonorifics.includes(w))) {
    return "female";
  }

  // 2. Explicit Male Honorifics & Prefixes
  const maleHonorifics = [
    "mr",
    "md",
    "mohammad",
    "muhammad",
    "mohammed",
    "shaikh",
    "sheikh",
    "engr",
  ];
  const hasMaleHonorific = words.some((w) => maleHonorifics.includes(w));

  // 3. Known Bangladeshi & Muslim/Hindu Female Names
  const femaleNames = new Set([
    "shaheena", "shahina", "fatema", "fathima", "fatima", "sadia", "nusrat", "tasnim", "tasmia", "tahsin",
    "jeba", "umme", "farhana", "jannat", "jannatul", "sweety", "rabeya", "sabrina", "nadia", "afsana",
    "sharmin", "afrin", "fahmida", "samia", "samira", "rina", "kanta", "nipa", "debnath",
    "tazin", "akhanda", "meem", "fairuz", "fariha", "iffat", "iffath", "moumita", "anika", "nafisa",
    "youkee", "tumpa", "shanta", "shikha", "mousumi", "rupa", "sumaiya", "ananya", "tania", "moriom",
    "mariam", "dilruba", "shirin", "monira", "laboni", "shila", "jesmin", "asma", "munmun", "nargis",
    "roksana", "salma", "papiya", "poly", "shoma", "bipasha", "naznin", "shafia", "anindita", "mou",
    "choyti", "mitu", "shobha", "priya", "priyanka", "mitra", "tithi", "bushra", "lubna", "farzana",
    "mahjabin", "jesiara", "jonaki", "afroj", "rajia", "sharmin", "rumana", "kaniz", "tahmina", "sharifa",
    "kamrun", "nahar", "parvin", "shabnam", "shahnaz", "shirley", "eva", "shabana", "munira", "rezia",
    "oriana", "lea", "tasnia", "subah", "noshin", "muntaha", "snigdha", "somiya", "namirah", "kheya", "sarna",
    "prome", "oishee", "maliha", "nawrin", "tabassum", "diyan", "mohona", "tarmin", "shimu", "raisa", "reza",
    "zaha", "shanjida", "debosre", "dristy", "swapna"
  ]);

  if (words.some((w) => femaleNames.has(w))) {
    return "female";
  }

  if (hasMaleHonorific) {
    return "male";
  }

  // Default to male for academic portal consistency
  return "male";
}

interface FacultyAvatarProps {
  image?: string | null;
  name: string;
  initial?: string | null;
  designation?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  showInitialBadge?: boolean;
}

/**
 * Injects Retina-ready, face-centered Cloudinary optimizations so faculty portraits
 * render razor-sharp at any avatar size without browser downscale blur.
 */
function buildCrispAvatarSrc(rawUrl: string, size: "sm" | "md" | "lg" | "xl"): string {
  const targetPx = size === "xl" ? 280 : size === "lg" ? 200 : 144;
  if (rawUrl.includes("res.cloudinary.com/") && rawUrl.includes("/image/upload/")) {
    const marker = "/image/upload/";
    const idx = rawUrl.indexOf(marker);
    if (idx !== -1) {
      const rest = rawUrl.slice(idx + marker.length);
      // Only inject if not already transformed (next segment starts with v<digits>/ or folder)
      if (/^v\d+\//.test(rest) || !rest.includes(",")) {
        return `${rawUrl.slice(0, idx + marker.length)}f_auto,q_auto:best,c_fill,g_face,e_sharpen:60,w_${targetPx},h_${targetPx},dpr_2.0/${rest}`;
      }
    }
  }
  return rawUrl;
}

function getFallbackInitials(name: string, initial?: string | null): string {
  const cleanInit = (initial || "").trim().toUpperCase();
  if (cleanInit && cleanInit.length <= 5) return cleanInit;
  const parts = (name || "FM")
    .replace(/^(prof\.|dr\.|mr\.|ms\.|mrs\.|engr\.)\s+/gi, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return ((parts[0]?.[0] || "") + (parts[parts.length - 1]?.[0] || "")).toUpperCase() || "FM";
}

export default function FacultyAvatar({
  image,
  name,
  initial,
  designation,
  size = "md",
  className = "",
}: FacultyAvatarProps) {
  const [imageError, setImageError] = useState(false);

  const gender = detectFacultyGender(name, designation);
  const isFemale = gender === "female";

  const trimmedImage = typeof image === "string" ? image.trim() : "";
  const secondProtoIdx = trimmedImage.indexOf("https://", 8);
  const cleanImage = secondProtoIdx > 0 ? trimmedImage.slice(0, secondProtoIdx).trim() : trimmedImage;
  const lowerImage = cleanImage.toLowerCase();

  // Check if image URL is a valid, crisp asset (filter out broken hotlinks and tiny thumbnails)
  const isValidUrl =
    Boolean(cleanImage) &&
    !imageError &&
    (cleanImage.startsWith("http://") ||
      cleanImage.startsWith("https://") ||
      cleanImage.startsWith("/uploads/") ||
      cleanImage.startsWith("data:image/")) &&
    !lowerImage.includes("avatar_blue") &&
    !lowerImage.includes("flaticon.com") &&
    !lowerImage.includes("encrypted-tbn0");

  // Dimension presets
  const sizeClasses = {
    sm: "w-10 h-10 rounded-xl",
    md: "w-14 h-14 rounded-2xl",
    lg: "w-20 h-20 rounded-2xl",
    xl: "w-28 h-28 rounded-3xl",
  }[size];

  const textSizeClass = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-xl",
    xl: "text-2xl",
  }[size];

  const isFallback = !isValidUrl;
  const optimizedSrc = isFallback ? "" : buildCrispAvatarSrc(cleanImage, size);
  const initials = getFallbackInitials(name, initial);

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-800/90 shadow-sm ring-1 ring-slate-200/80 dark:ring-white/10 flex items-center justify-center select-none ${sizeClasses} ${className}`}
    >
      {isFallback ? (
        <div
          aria-label={name}
          className={`w-full h-full flex items-center justify-center font-black tracking-tight text-white ${textSizeClass} ${
            isFemale
              ? "bg-gradient-to-br from-purple-600 via-fuchsia-600 to-indigo-700"
              : "bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-800"
          }`}
        >
          {initials}
        </div>
      ) : (
        <img
          src={optimizedSrc}
          alt={name}
          decoding="async"
          className="w-full h-full object-cover object-[center_18%]"
          onLoad={(e) => {
            const imgEl = e.currentTarget;
            if (imgEl.naturalWidth > 0 && (imgEl.naturalWidth < 40 || imgEl.naturalHeight < 40)) {
              setImageError(true);
            }
          }}
          onError={() => setImageError(true)}
          loading="lazy"
        />
      )}
    </div>
  );
}
