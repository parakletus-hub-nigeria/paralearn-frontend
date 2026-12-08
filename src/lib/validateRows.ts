/**
 * Validator functions for Bulk User Import
 * These can be used during the "Map Columns" or "Validate Data" steps.
 */

// 1. Validate Email
export const validateEmail = (email: string): boolean => {
  if (!email) return false;
  // Standard regex for email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(String(email).toLowerCase());
};

// 2. Validate Names (First Name / Last Name)
export const validateName = (name: string): boolean => {
  if (!name || String(name).trim() === "") {
    return false;
  }
  if (String(name).length < 2) {
    return false;
  }
  // Optional: Check for invalid characters (numbers, special chars)
  // const nameRegex = /^[a-zA-Z\s\-']+$/;
  // if (!nameRegex.test(name)) return false;

  return true;
};

// 3. Validate Role
export const validateRole = (role: string): boolean => {
  if (!role) return false;

  // Normalize input (handle if it came in as array or string)
  const roleStr = Array.isArray(role) ? role[0] : String(role);
  const validRoles = ["student", "teacher", "admin"];

  return validRoles.includes(roleStr.toLowerCase());
};

// 4. Validate Date of Birth
export const validateDateOfBirth = (dob: string | number): boolean => {
  if (!dob) return false;

  let jsDate: Date;

  // 1. Handle Excel Serial Numbers (e.g., 36617)
  if (typeof dob === "number") {
    jsDate = new Date((dob - 25569) * 86400 * 1000);
  }
  // 2. Handle Strings (supports "DD/MM/YYYY", "DD-MM-YYYY", "YYYY-MM-DD")
  else {
    const dobStr = String(dob).trim();

    // Regex to detect separators (/ or -)
    // Matches: 2000-01-01, 2000/01/01, 01-01-2000, 01/01/2000
    const dateParts = dobStr.split(/[-/]/);

    if (dateParts.length !== 3) return false;

    let year: number, month: number, day: number;

    // Check if the first part is the Year (ISO format: YYYY-MM-DD)
    if (dateParts[0].length === 4) {
      year = parseInt(dateParts[0]);
      month = parseInt(dateParts[1]);
      day = parseInt(dateParts[2]);
    }
    // Otherwise assume Day-Month-Year (Common format: DD-MM-YYYY)
    // Note: This prioritizes DD/MM over MM/DD (Standard in Nigeria/UK/Europe)
    else if (dateParts[2].length === 4) {
      day = parseInt(dateParts[0]);
      month = parseInt(dateParts[1]);
      year = parseInt(dateParts[2]);
    } else {
      return false; // Unknown format
    }

    // Create date manually (Month is 0-indexed in JS, so we subtract 1)
    jsDate = new Date(year, month - 1, day);
  }

  // --- VALIDATION CHECKS ---

  // Is it a valid date object?
  if (isNaN(jsDate.getTime())) return false;

  const now = new Date();
  const minDate = new Date();
  minDate.setFullYear(now.getFullYear() - 100); // Max age 100 years

  // Future check (Date cannot be in the future)
  if (jsDate > now) return false;

  // Too old check (User cannot be older than 100)
  if (jsDate < minDate) return false;

  return true;
};

// 5. Validate Gender
export const validateGender = (gender: string): boolean => {
  if (!gender) return false;

  const validGenders = ["male", "female"];
  const normalizedGender = String(gender).trim().toLowerCase();

  return validGenders.includes(normalizedGender);
};

// --- Helper: Validate a complete row object ---
// Requires firstName and lastName; students also need a class and gender.
// Email and date of birth are optional (checked only when filled in).
export const validateUserRow = (row: any, rowIndex: number, uploadType: "student" | "teacher", existingEmails: Set<string>) => {
  // ── Normalized key lookup ──
  // Strip spaces, underscores, hyphens and lowercase all keys so that
  // "Email Address", "email_address", "EMAIL", "E-mail" etc. all resolve correctly.
  const normMap: Record<string, any> = {};
  for (const [k, v] of Object.entries(row)) {
    normMap[k.toLowerCase().replace(/[\s_\-]+/g, "")] = v;
  }
  const norm = (key: string) => normMap[key] || "";

  // ── Smart Property Access Helpers ──
  const getGender = () => norm("gender") || norm("sex");
  const getDob = () => norm("dateofbirth") || norm("dob") || norm("birthdate") || norm("birthday");
  const getClass = () => norm("classname") || norm("class") || norm("grade") || norm("section");
  const getFirstName = () => norm("firstname") || norm("first");
  const getLastName = () => norm("lastname") || norm("surname") || norm("last");
  const getEmail = () => norm("email") || norm("emailaddress") || norm("mail");

  // Email is optional, as in the backend: a blank one gets a generated login.
  // Anything typed in must still be a valid email.
  const hasEmail = String(getEmail()).trim() !== "";
  const isEmailValid = !hasEmail || validateEmail(getEmail());
  const isFirstNameValid = validateName(getFirstName());
  const isLastNameValid = validateName(getLastName());

  let isValid = isEmailValid && isFirstNameValid && isLastNameValid;
  let errorMsg = "";

  if (!isEmailValid) errorMsg = "Invalid Email";
  else if (!isFirstNameValid) errorMsg = "Invalid First Name";
  else if (!isLastNameValid) errorMsg = "Invalid Last Name";

  // Check against duplicate emails if we have them and it's otherwise valid
  if (isValid && hasEmail && existingEmails && existingEmails.has(String(getEmail()).toLowerCase().trim())) {
    isValid = false;
    errorMsg = "Email already in use";
  }

  // Student specific validation
  if (uploadType === "student") {
    // Date of birth is optional, as for teachers, but must be valid when given
    const isDobValid = String(getDob()).trim() === "" || validateDateOfBirth(getDob());
    const isGenderValid = validateGender(getGender());
    const isClassValid = !!(getClass() && String(getClass()).trim() !== "");

    if (isValid) {
      if (!isClassValid) { isValid = false; errorMsg = "Missing/Invalid Class"; }
      else if (!isDobValid) { isValid = false; errorMsg = "Invalid Date of Birth"; }
      else if (!isGenderValid) { isValid = false; errorMsg = "Invalid Gender"; }
    }
  }

  // Teacher specific validation
  if (uploadType === "teacher") {
     const isDobValid = validateDateOfBirth(getDob());
     const isGenderValid = validateGender(getGender());
     if (isValid) {
      if (!isDobValid && getDob()) { isValid = false; errorMsg = "Invalid Date of Birth format"; } 
      else if (!isGenderValid && getGender()) { isValid = false; errorMsg = "Invalid Gender format"; }
     }
  }

  return {
    rowIndex,
    isValid,
    errorMsg,
    data: row,
  };
};
