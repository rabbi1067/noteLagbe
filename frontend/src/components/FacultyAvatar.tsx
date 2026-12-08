"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";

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

const NEXT_IMAGE_HOSTS = new Set([
  "res.cloudinary.com",
  "images.unsplash.com",
  "seu.edu.bd",
  "ums-local.seu.edu.bd",
  "api.dicebear.com",
]);

function canUseNextImage(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      NEXT_IMAGE_HOSTS.has(host) ||
      host.endsWith(".r2.dev") ||
      host.endsWith(".r2.cloudflarestorage.com")
    );
  } catch {
    return false;
  }
}

function normalizeFacultyImageUrl(raw?: string | null): string {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed) return "";
  const secondProtoIdx = trimmed.indexOf("https://", 8);
  const clean = secondProtoIdx > 0 ? trimmed.slice(0, secondProtoIdx).trim() : trimmed;
  if (!clean) return "";

  // Convert legacy saved-webpage local paths to official SEU UMS server URLs
  if (clean.includes("Southeast University_files/") && !clean.toLowerCase().includes("avatar_blue")) {
    const fileName = clean.split("Southeast University_files/").pop()?.trim();
    if (fileName) {
      return `https://ums-local.seu.edu.bd/file-server/v/2.0.0/profile-picture/${fileName}`;
    }
  }
  return clean;
}

/**
 * Serves full-clarity Cloudinary faculty portraits without upscaling small face crops
 * or double-compressing through Next.js image proxy.
 */
function buildCrispAvatarSrc(rawUrl: string): string {
  if (rawUrl.includes("res.cloudinary.com/") && rawUrl.includes("/image/upload/")) {
    const marker = "/image/upload/";
    const idx = rawUrl.indexOf(marker);
    if (idx !== -1) {
      const rest = rawUrl.slice(idx + marker.length);
      if (/^v\d+\//.test(rest) || !rest.includes(",")) {
        // c_limit ensures small portraits are NEVER stretched/blurred while capping giant camera photos at 720px
        return `${rawUrl.slice(0, idx + marker.length)}f_auto,q_auto:best,c_limit,w_720,h_720/${rest}`;
      }
    }
  }
  return rawUrl;
}

export default function FacultyAvatar({
  image,
  name,
  designation,
  size = "md",
  className = "",
}: FacultyAvatarProps) {
  const [imageError, setImageError] = useState(false);
  const [nextOptFailed, setNextOptFailed] = useState(false);

  useEffect(() => {
    setImageError(false);
    setNextOptFailed(false);
  }, [image]);

  const gender = detectFacultyGender(name, designation);
  const isFemale = gender === "female";

  const cleanImage = normalizeFacultyImageUrl(image);
  const lowerImage = cleanImage.toLowerCase();

  // Check if image URL is a valid, publicly loadable asset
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

  const sizeClasses = {
    sm: "w-10 h-10 rounded-xl",
    md: "w-14 h-14 rounded-2xl",
    lg: "w-20 h-20 rounded-2xl",
    xl: "w-28 h-28 rounded-3xl",
  }[size];

  // Provide 2x Retina pixel targets so high-DPR displays render sharp portraits
  const pixelDim = {
    sm: 160,
    md: 224,
    lg: 320,
    xl: 448,
  }[size];

  const isFallback = !isValidUrl;
  const fallbackSrc = isFemale ? "/avatars/female_seu.png" : "/avatars/male_seu.png";
  const optimizedSrc = isFallback ? fallbackSrc : buildCrispAvatarSrc(cleanImage);
  const isCloudinary = !isFallback && optimizedSrc.includes("res.cloudinary.com/");
  const useNextOpt = !isFallback && !isCloudinary && !nextOptFailed && canUseNextImage(optimizedSrc);

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-white dark:bg-slate-900 shadow-sm border border-slate-200 dark:border-slate-800 flex items-center justify-center ${sizeClasses} ${className}`}
    >
      {isFallback ? (
        <Image
          src={fallbackSrc}
          alt={name}
          width={pixelDim}
          height={pixelDim}
          quality={95}
          className="w-full h-full object-contain p-1"
        />
      ) : useNextOpt ? (
        <Image
          src={optimizedSrc}
          alt={name}
          width={pixelDim}
          height={pixelDim}
          quality={95}
          className="w-full h-full object-cover object-[center_18%]"
          onError={() => setNextOptFailed(true)}
        />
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
