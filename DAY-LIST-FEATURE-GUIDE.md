# Day List Import Feature - User Guide

## Overview

The Day List Import feature allows you to import your daily appointment schedule (from paper, PDF, image, or text file) into the Leveret Viewer. Once imported, the app will automatically initialize patient context and provide a baseline UDA band estimate before you even start analyzing X-rays.

## Supported File Formats

### 1. **CSV / Plain Text Files**
Expected format: `HH:MM, Patient Name, Treatment Type`

Example:
```
09:00, Sarah Johnson, Routine Exam
09:30, Michael Chen, Filling
10:00, Emma Williams, Root Canal Treatment
```

### 2. **PDF Files**
Scanned day lists, appointment books, or digital PDFs. The app uses PDF.js to extract text.

### 3. **Images (PNG, JPG, etc.)**
Photos of printed schedules or handwritten day lists. The app uses Tesseract.js OCR to read the text.

## How to Use

### Step 1: Import Your Day List
1. Click the **"Import Schedule"** button in the "Day List Import" section
2. Select your file (PDF, image, CSV, or text)
3. Wait for the processing to complete (you'll see a progress bar)

### Step 2: Select an Appointment
Once imported, the app will:
- **Automatically select** the next appointment based on the current time
- Show the appointment details: time, patient name, and treatment type
- Display the **Initial Band Estimate** (e.g., "Band 1" for routine exam, "Band 2b" for root canal)

You can manually select a different appointment from the dropdown if needed.

### Step 3: Proceed with Analysis
With the patient context loaded:
1. Upload the X-ray
2. Record/paste clinical dictation
3. The UDA band calculation will now include the appointment context in its reasoning chain

### Step 4: View Unified Context JSON
Click the **"Context JSON"** button to view the complete unified context object that includes:
- Appointment context (patient name, time, initial band estimate)
- X-ray findings (tooth numbers, conditions, confidence)
- Dictation input (raw transcript, detected intent)
- UDA inference logic (calculated band, reasoning chain)

## Example Workflow

**Scenario:** It's 10:00 AM, and Emma Williams (Root Canal Treatment appointment) just sat down.

1. **Import day list** → App auto-selects Emma's 10:00 appointment
2. **Patient badge shows:** "👤 Emma Williams | 10:00 | Root Canal Treatment"
3. **Initial Band Estimate:** Band 1 (baseline for routine exam) → Will become Band 2b/2c if RCT confirmed

4. **Upload X-ray** → AI detects periapical lesion on molar
5. **Record dictation:** "This is UR6 with significant periapical pathology. Recommend molar RCT."
6. **UDA band updates:** Band 2c (Molar RCT takes highest priority)

**Reasoning chain visible in "Logic Applied":**
```
Initial: Band 1 (Routine Exam from day list).
Dictation: Molar RCT detected → Band 2c (highest priority override).
X-ray confirms: periapical lesion.
```

## Sample Files

A sample day list is provided: **`sample-day-list.csv`**

This contains a typical morning/afternoon schedule with various treatment types for testing.

## UDA Band Mapping

The app estimates initial bands based on treatment type:

| Treatment Type | Initial Band |
|---|---|
| Routine Exam, Check-up, Cleaning | Band 1 |
| Simple Fillings (1-2) | Band 2a |
| Multiple Fillings (3+) | Band 2b |
| Root Canal, Endodontic | Band 2b |
| Molar RCT | Band 2c (if detected via dictation) |
| Extraction | Band 2a |
| SRP, Periodontal Therapy | Band 2a |
| Crown, Bridge, Implant | Band 2b |

**Note:** These are *baseline* estimates. The final band is calculated based on actual findings + dictation + X-ray analysis.

## Troubleshooting

### "Failed to parse day list"
- Check file format: expected `HH:MM, Name, Treatment`
- Ensure time is in 24-hour format (09:00, not 9:00 AM)
- Remove header rows if present

### OCR not working on images
- Ensure image is clear and readable
- Try a higher resolution photo
- Tesseract.js works best with printed text

### No appointment auto-selected
- Check if any appointments match current time (within ±30 min window)
- Use the dropdown to manually select an appointment

### Context JSON is empty or incomplete
- Ensure you've uploaded an X-ray and/or recorded dictation
- The JSON includes only the data that's been populated

## Data Privacy

- All OCR processing happens in your browser (no cloud upload)
- Day list data is stored only in session memory
- No data is sent to external servers
- Clearing the day list removes all appointment context

## Clear Day List

To start fresh with a new patient or new day list:
1. Click the **"X"** button on the patient badge, or
2. Click **"Import Schedule"** again and load a new file

## Advanced: Text Format Variations

The app accepts these delimiters:
- Comma: `10:00, John Smith, Filling`
- Pipe: `10:00 | John Smith | Filling`
- Tab: `10:00\tJohn Smith\tFilling`
- Multiple spaces: `10:00    John Smith    Filling`

---

**Questions?** Refer to the implementation documentation or contact the development team.
