export interface TimeSlot {
  day: string;
  start: string;
  end: string;
  room: string;
  startMinutes?: number;
  endMinutes?: number;
}

export interface OfferedSectionItem {
  id?: number;
  courseCode: string;
  sectionNumber: string;
  courseTitle: string;
  credits: number;
  facultyInitial: string;
  facultyName: string;
  availableSeats?: number;
  scheduleText: string;
  scheduleJson?: string;
  slots: TimeSlot[];
  semester?: string;
}
