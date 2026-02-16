import Tesseract from 'tesseract.js';
import * as pdfjsLib from 'pdfjs-dist';

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

/**
 * Parse plain text day list (CSV or line-separated format)
 * Expected formats:
 * - "10:15, John Smith, Routine Exam"
 * - "10:15 John Smith Routine Exam"
 * - Tab or pipe separated
 */
export async function parseTextDayList(text) {
  try {
    const lines = text.trim().split('\n').filter(line => line.trim());
    const appointments = [];
    let id = 1;

    for (const line of lines) {
      // Skip header rows or empty lines
      if (line.match(/^(time|appointment|patient)/i)) continue;

      // Try multiple delimiters: comma, pipe, tab
      let parts = line.split(/[,|]\s*/).filter(p => p.trim());
      if (parts.length < 2) {
        parts = line.split(/\s{2,}/).filter(p => p.trim());
      }

      if (parts.length >= 2) {
        const time = parts[0]?.trim() || '';
        const patientName = parts[1]?.trim() || '';
        const treatment = parts[2]?.trim() || 'Routine Exam';

        // Validate time format (HH:MM or H:MM)
        if (time.match(/^\d{1,2}:\d{2}$/)) {
          appointments.push({
            time,
            patientName,
            treatment,
            notes: '',
            id: `appt_${id++}`
          });
        }
      }
    }

    return {
      appointments,
      extractedAt: new Date().toISOString(),
      source: 'text',
      success: appointments.length > 0,
      message: `Parsed ${appointments.length} appointments`
    };
  } catch (error) {
    return {
      appointments: [],
      extractedAt: new Date().toISOString(),
      source: 'text',
      success: false,
      message: `Error parsing text: ${error.message}`
    };
  }
}

/**
 * Parse image day list (PNG/JPG) using OCR
 */
export async function parseImageDayList(imageFile, onProgress) {
  try {
    const reader = new FileReader();

    return new Promise((resolve, reject) => {
      reader.onload = async (e) => {
        try {
          const imageData = e.target.result;

          // Use Tesseract OCR
          const result = await Tesseract.recognize(
            imageData,
            'eng',
            {
              logger: (m) => {
                if (onProgress) onProgress(m.progress);
              }
            }
          );

          const text = result.data.text;
          const parsed = await parseTextDayList(text);

          resolve({
            ...parsed,
            source: 'image',
            rawOcrText: text
          });
        } catch (error) {
          reject({
            appointments: [],
            extractedAt: new Date().toISOString(),
            source: 'image',
            success: false,
            message: `OCR error: ${error.message}`
          });
        }
      };

      reader.onerror = () => {
        reject({
          appointments: [],
          extractedAt: new Date().toISOString(),
          source: 'image',
          success: false,
          message: 'Failed to read image file'
        });
      };

      reader.readAsDataURL(imageFile);
    });
  } catch (error) {
    return {
      appointments: [],
      extractedAt: new Date().toISOString(),
      source: 'image',
      success: false,
      message: `Error processing image: ${error.message}`
    };
  }
}

/**
 * Parse PDF day list
 */
export async function parsePdfDayList(pdfFile, onProgress) {
  try {
    const reader = new FileReader();

    return new Promise((resolve, reject) => {
      reader.onload = async (e) => {
        try {
          const arrayBuffer = e.target.result;
          const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
          let fullText = '';

          for (let i = 0; i < pdf.numPages; i++) {
            const page = await pdf.getPage(i + 1);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map((item) => item.str).join(' ');
            fullText += pageText + '\n';

            if (onProgress) {
              onProgress((i + 1) / pdf.numPages);
            }
          }

          const parsed = await parseTextDayList(fullText);

          resolve({
            ...parsed,
            source: 'pdf',
            rawPdfText: fullText
          });
        } catch (error) {
          reject({
            appointments: [],
            extractedAt: new Date().toISOString(),
            source: 'pdf',
            success: false,
            message: `PDF parsing error: ${error.message}`
          });
        }
      };

      reader.onerror = () => {
        reject({
          appointments: [],
          extractedAt: new Date().toISOString(),
          source: 'pdf',
          success: false,
          message: 'Failed to read PDF file'
        });
      };

      reader.readAsArrayBuffer(pdfFile);
    });
  } catch (error) {
    return {
      appointments: [],
      extractedAt: new Date().toISOString(),
      source: 'pdf',
      success: false,
      message: `Error processing PDF: ${error.message}`
    };
  }
}

/**
 * Detect file type and parse accordingly
 */
export async function parseDayListFile(file, onProgress) {
  const fileName = file.name.toLowerCase();

  if (fileName.endsWith('.pdf')) {
    return await parsePdfDayList(file, onProgress);
  } else if (fileName.match(/\.(png|jpg|jpeg|gif|webp)$/i)) {
    return await parseImageDayList(file, onProgress);
  } else if (fileName.match(/\.(txt|csv)$/i)) {
    const text = await file.text();
    return await parseTextDayList(text);
  } else {
    // Try text first, fall back to image
    try {
      const text = await file.text();
      return await parseTextDayList(text);
    } catch {
      return await parseImageDayList(file, onProgress);
    }
  }
}

/**
 * Find next appointment based on current time
 * Returns appointment closest to now (within window)
 */
export function findNextAppointment(appointments) {
  if (!appointments || appointments.length === 0) {
    return null;
  }

  const now = new Date();
  const currentTimeMinutes = now.getHours() * 60 + now.getMinutes();

  // Find appointment closest to current time (within -30min to +5min window)
  let closest = null;
  let closestDiff = Infinity;

  for (const appt of appointments) {
    const [hours, minutes] = appt.time.split(':').map(Number);
    const apptTimeMinutes = hours * 60 + minutes;
    const diff = apptTimeMinutes - currentTimeMinutes;

    // Only consider appointments within window
    if (diff >= -30 && diff <= 5) {
      const absDiff = Math.abs(diff);
      if (absDiff < closestDiff) {
        closestDiff = absDiff;
        closest = appt;
      }
    }
  }

  return closest;
}

/**
 * Map treatment type to initial UDA band estimate
 */
export function estimateInitialBand(treatment) {
  const treatmentLower = (treatment || '').toLowerCase();

  if (treatmentLower.match(/exam|check\s?up|prophylaxis|cleaning|review/)) {
    return 'Band 1';
  } else if (treatmentLower.match(/filling|restoration|composite/)) {
    return 'Band 2a';
  } else if (treatmentLower.match(/root\s?canal|rct|endo/)) {
    return 'Band 2b';
  } else if (treatmentLower.match(/extraction|exodont|removal/)) {
    return 'Band 2a';
  } else if (treatmentLower.match(/crown|bridge|implant/)) {
    return 'Band 2b';
  } else if (treatmentLower.match(/perio|srp|scaling|root\s?plan/)) {
    return 'Band 2a';
  } else {
    return 'Band 1';
  }
}
