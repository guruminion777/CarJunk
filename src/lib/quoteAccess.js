import rateLimit from "express-rate-limit";

// ✅ UPDATED: Validate 6-character access token format
export function validateAccessToken(token) {
  // Check if token exists and has valid format
  if (!token || typeof token !== "string") {
    return false;
  }

  // ✅ UPDATED: Check length (should be 6 characters instead of 16)
  if (token.length !== 6) {
    return false;
  }

  // ✅ UPDATED: Check if token contains only valid characters (6 alphanumeric uppercase)
  const validTokenPattern = /^[A-Z0-9]{6}$/;
  return validTokenPattern.test(token);
}

// ✅ NEW: Validate Quote ID format (also 6 characters)
export function validateQuoteId(quoteId) {
  // Check if quoteId exists and has valid format
  if (!quoteId || typeof quoteId !== "string") {
    return false;
  }

  // Check length (should be 6 characters)
  if (quoteId.length !== 6) {
    return false;
  }

  // Check if quoteId contains only valid characters (6 alphanumeric uppercase)
  const validQuoteIdPattern = /^[A-Z0-9]{6}$/;
  return validQuoteIdPattern.test(quoteId);
}

// ✅ NEW: Normalize token input (convert to uppercase, trim whitespace)
export function normalizeToken(token) {
  if (!token || typeof token !== "string") {
    return "";
  }

  return token.trim().toUpperCase();
}

// ✅ NEW: Validate and normalize access token
export function validateAndNormalizeAccessToken(token) {
  const normalizedToken = normalizeToken(token);

  return {
    isValid: validateAccessToken(normalizedToken),
    normalizedToken: normalizedToken,
    errors: getTokenValidationErrors(normalizedToken),
  };
}

// ✅ NEW: Get detailed validation errors for better user feedback
export function getTokenValidationErrors(token) {
  const errors = [];

  if (!token || typeof token !== "string") {
    errors.push("Access token is required");
    return errors;
  }

  if (token.length === 0) {
    errors.push("Access token cannot be empty");
  } else if (token.length < 6) {
    errors.push(
      `Access token is too short (${token.length} characters, needs 6)`
    );
  } else if (token.length > 6) {
    errors.push(
      `Access token is too long (${token.length} characters, needs 6)`
    );
  }

  const invalidChars = token.match(/[^A-Z0-9]/g);
  if (invalidChars) {
    errors.push(
      `Invalid characters found: ${[...new Set(invalidChars)].join(
        ", "
      )}. Only letters A-Z and numbers 0-9 are allowed.`
    );
  }

  return errors;
}

// Rate limiting for customer actions
export const customerActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 requests per windowMs
  message: {
    error: "Too many requests from this IP, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiting for quote access
export const quoteAccessLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // Limit each IP to 30 requests per windowMs
  message: {
    error: "Too many quote access requests, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// ✅ ENHANCED: Rate limiting for token validation attempts
export const tokenValidationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // Allow more validation attempts since tokens are shorter
  message: {
    error: "Too many token validation attempts, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Validate customer action permissions
export function validateActionPermissions(quote, action) {
  if (!quote || !action) {
    return { valid: false, error: "Invalid quote or action" };
  }

  switch (action) {
    case "cancel":
      if (!quote.canCustomerCancel()) {
        return {
          valid: false,
          error: "Quote cannot be cancelled in current status",
        };
      }
      break;

    case "reschedule":
      if (!quote.canCustomerReschedule()) {
        return {
          valid: false,
          error: "Quote cannot be rescheduled in current status",
        };
      }
      break;

    case "update":
      if (!["pending", "accepted", "pickup_scheduled"].includes(quote.status)) {
        return {
          valid: false,
          error: "Quote cannot be updated in current status",
        };
      }
      break;

    default:
      return { valid: false, error: "Invalid action type" };
  }

  return { valid: true };
}

// ✅ ENHANCED: Input sanitization helpers with better security
export function sanitizeInput(input) {
  if (typeof input !== "string") {
    return input;
  }

  // Remove potentially dangerous characters and normalize
  return input
    .replace(/[<>]/g, "") // Remove HTML tags
    .replace(/javascript:/gi, "") // Remove javascript: protocol
    .replace(/on\w+=/gi, "") // Remove event handlers
    .replace(/[\x00-\x1f\x7f]/g, "") // Remove control characters
    .trim();
}

// ✅ NEW: Sanitize access token input specifically
export function sanitizeAccessToken(token) {
  if (!token || typeof token !== "string") {
    return "";
  }

  // Remove any non-alphanumeric characters and convert to uppercase
  return token
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .substring(0, 6); // Ensure max 6 characters
}

// Validate cancellation reason
export function validateCancellationReason(reason) {
  const validReasons = [
    "changed_mind",
    "found_better_offer",
    "vehicle_sold_elsewhere",
    "family_decision",
    "financial_reasons",
    "timing_issues",
    "other",
  ];

  return validReasons.includes(reason);
}

// Validate reschedule reason
export function validateRescheduleReason(reason) {
  const validReasons = [
    "schedule_conflict",
    "weather_concerns",
    "location_change",
    "personal_emergency",
    "vehicle_accessibility",
    "other",
  ];

  return validReasons.includes(reason);
}

// ✅ NEW: Comprehensive validation for customer contact info updates
export function validateContactUpdate(updates) {
  const errors = [];
  const sanitized = {};

  if (updates.name) {
    const name = sanitizeInput(updates.name);
    if (name.length < 2) {
      errors.push("Name must be at least 2 characters long");
    } else if (name.length > 100) {
      errors.push("Name must be less than 100 characters");
    } else {
      sanitized.name = name;
    }
  }

  if (updates.email) {
    const email = sanitizeInput(updates.email).toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      errors.push("Invalid email format");
    } else {
      sanitized.email = email;
    }
  }

  if (updates.phone) {
    const phone = sanitizeInput(updates.phone).replace(/\D/g, ""); // Keep only digits
    if (phone.length < 10) {
      errors.push("Phone number must be at least 10 digits");
    } else if (phone.length > 15) {
      errors.push("Phone number must be less than 15 digits");
    } else {
      sanitized.phone = phone;
    }
  }

  if (updates.address) {
    const address = sanitizeInput(updates.address);
    if (address.length > 200) {
      errors.push("Address must be less than 200 characters");
    } else {
      sanitized.address = address;
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized,
  };
}

// ✅ NEW: Validate pickup schedule data
export function validatePickupSchedule(scheduleData) {
  const errors = [];

  if (!scheduleData.date) {
    errors.push("Pickup date is required");
  } else {
    const pickupDate = new Date(scheduleData.date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (pickupDate < today) {
      errors.push("Pickup date cannot be in the past");
    }

    // Check if date is within reasonable future (e.g., 30 days)
    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + 30);
    if (pickupDate > maxDate) {
      errors.push("Pickup date cannot be more than 30 days in the future");
    }
  }

  if (!scheduleData.time) {
    errors.push("Pickup time is required");
  }

  const validTimeSlots = ["morning", "afternoon", "evening", "flexible"];
  if (
    scheduleData.timeSlot &&
    !validTimeSlots.includes(scheduleData.timeSlot)
  ) {
    errors.push("Invalid time slot selected");
  }

  if (
    scheduleData.specialInstructions &&
    scheduleData.specialInstructions.length > 500
  ) {
    errors.push("Special instructions must be less than 500 characters");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

// ✅ NEW: Security helper to check for suspicious patterns
export function detectSuspiciousActivity(input) {
  if (!input || typeof input !== "string") {
    return false;
  }

  const suspiciousPatterns = [
    /script/gi,
    /javascript/gi,
    /vbscript/gi,
    /onload/gi,
    /onerror/gi,
    /eval\(/gi,
    /document\./gi,
    /window\./gi,
    /<iframe/gi,
    /<object/gi,
    /<embed/gi,
  ];

  return suspiciousPatterns.some((pattern) => pattern.test(input));
}

// ✅ NEW: Export validation constants for consistency
export const VALIDATION_CONSTANTS = {
  ACCESS_TOKEN_LENGTH: 6,
  QUOTE_ID_LENGTH: 6,
  MAX_NAME_LENGTH: 100,
  MIN_NAME_LENGTH: 2,
  MAX_ADDRESS_LENGTH: 200,
  MAX_SPECIAL_INSTRUCTIONS_LENGTH: 500,
  MIN_PHONE_DIGITS: 10,
  MAX_PHONE_DIGITS: 15,
  MAX_PICKUP_DAYS_AHEAD: 30,
};
