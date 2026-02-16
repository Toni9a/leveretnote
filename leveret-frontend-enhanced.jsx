import React, { useState, useRef } from 'react';
import { Upload, Mic, MicOff, FileText, AlertCircle, CheckCircle2, Zap, BookOpen, Copy, X, ChevronDown } from 'lucide-react';
import { parseDayListFile, findNextAppointment, estimateInitialBand } from './leveret-day-list-processor.js';

export default function LeveretViewer() {
  const [xrayImage, setXrayImage] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [dictation, setDictation] = useState('');
  const [findings, setFindings] = useState([]);
  const [udaBand, setUdaBand] = useState(null);
  const [detectedTreatments, setDetectedTreatments] = useState([]);
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [activeTab, setActiveTab] = useState('ai');
  const [processingStatus, setProcessingStatus] = useState(0);
  const [showPracticeExamples, setShowPracticeExamples] = useState(false);
  const [selectedExample, setSelectedExample] = useState(null);
  const [dayListData, setDayListData] = useState(null);
  const [activeAppointment, setActiveAppointment] = useState(null);
  const [appointmentList, setAppointmentList] = useState([]);
  const [showAppointmentDropdown, setShowAppointmentDropdown] = useState(false);
  const [dayListProcessingStatus, setDayListProcessingStatus] = useState(0);
  const fileInputRef = useRef(null);
  const dayListInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);

  // UK Dental Practice Phrases - Real clinical dictation examples
  const practicePhrasesDB = {
    periapical: {
      title: "Periapical Lesion Case (Based off Cranio Analysis)",
      icon: "⚠️",
      phrases: [
        "Looking at this PA, we have a clear periapical radiolucency on the upper left six. The crown appears intact but there's significant bone loss around the apex. Post visible in the canal, suggesting previous RCT. Vertical bone loss evident. We need to consider either endodontic retreatment or apical surgery.",
        "Patient reports sensitivity on UL6. PA shows dark lesion at the apex with associated bone loss. Crown's intact but the endodontics have failed. Given the periapical lesion size and bone destruction, I'm recommending apicoectomy with bone regeneration.",
        "Periapical examination reveals radiolucency extending 8mm apical to UL6. Significant vertical bone loss on the distal. Deep probing present buccal. Diagnosis: failed root canal with endo-perio lesion. Plan: SRP first, then assess for perio-endo management.",
      ]
    },
    simple: {
      title: "Simple Restorative (Band 2a)",
      icon: "✓",
      phrases: [
        "UR1 and 2 with Class V cavitation at gingival margin. Minimal caries into enamel only. Plan two composite restorations.",
        "UL7 has Class II caries into dentine on the distal surface. No pulpal involvement. Will do composite restoration.",
        "One filling needed: UR5 with Class II caries. Simple composite, no complications.",
      ]
    },
    mid_complex: {
      title: "Mid-Complex (Band 2b - 3+ Fillings)",
      icon: "◆",
      phrases: [
        "Upper right: UR3, UR5, UR6 all have Class II caries into dentine. Three composite restorations. No RCT needed.",
        "Multiple cavities: UL3, UL5, UL6, UL7. All Class II, dentine involvement. Four restorations required. No endo complications.",
        "Lower arch: LR3, LR5, LR6 all with caries. Three fillings, standard UDA remuneration.",
      ]
    },
    molar_endo: {
      title: "Molar Endodontics (Band 2c - Highest)",
      icon: "⚡",
      phrases: [
        "UR6 requires molar root canal treatment. Periapical lesion present. Patient reported sensitivity. Will need to remove existing crown. Plan: RCT with microscope, then replacement crown.",
        "LR6 is heavily compromised. Pulp involved, periapical pathology evident on PA. Molar RCT indicated. This is Band 2c treatment - highest remuneration.",
        "Upper left molar, UR6, shows extensive decay and pulpal involvement. Radiograph confirms apical involvement. Recommend molar endodontic treatment with subsequent crown restoration.",
      ]
    },
    complex_pathway: {
      title: "Complex Pathway 1 (≥5 Carious Teeth, £284 Tariff)",
      icon: "💰",
      phrases: [
        "OPG shows significant caries burden: seven carious lesions into dentine across upper arch. UR3, UR5, UR6, UR7, UL3, UL5, UL6. Patient aged 32, systemically fit. Clearly meets Complex Pathway 1 criteria. Will require multiple restorations and SRP.",
        "FMX radiographs reveal patient has caries affecting six teeth into dentine: UR5, UR6, UR7, UL5, UL6, UL7. Plus BPE 3-4. This is a Complex Pathway 1 case - £284 fixed tariff over 6 months.",
        "Lower arch assessment shows caries into dentine on five different teeth. Generalized periodontitis present. Patient clearly requires Complex Pathway 1 intervention with comprehensive treatment plan.",
      ]
    },
    perio: {
      title: "Periodontal Management (SRP/Perio Therapy)",
      icon: "🦷",
      phrases: [
        "BPE screening: 3-4mm pockets throughout upper arch, with vertical bone loss on UR molars. Plaque control fair. Plan: oral hygiene instruction, SRP under local anaesthetic, chlorhexidine 0.2% rinse. Recheck in 4 weeks.",
        "Generalised periodontitis, BPE Code 4. Deep pockets 6-8mm on lower left quadrant. Significant vertical bone loss evident on radiographs. Stage III periodontitis. Specialist perio referral indicated.",
        "Patient has gingival recession 3-4mm and root exposure on lower front teeth. BPE 2. Periodontal status: Stage II. Plan fluoride application, root surface debridement, and oral hygiene optimization.",
      ]
    },
    extraction: {
      title: "Extractions & Unrestorable Teeth",
      icon: "✂️",
      phrases: [
        "LR5 is heavily restored with recurring caries and pulpal involvement. Root canal prognosis poor. Tooth unrestorable. Recommend extraction.",
        "UR7 shows advanced periapical lesion with significant bone loss surrounding root. Previous RCT failed. Recommend extraction given lesion size, extent of bone destruction.",
        "Multiple extractions indicated: UR4, UR5, LR6, LR7. All heavily carious and unrestorable. Plan for denture reconstruction or implant rehabilitation.",
      ]
    },
  };

  // Mock AI processing - simulates X-ray analysis
  const processXray = (file) => {
    setProcessingStatus(0);
    const interval = setInterval(() => {
      setProcessingStatus(prev => {
        if (prev >= 95) {
          clearInterval(interval);
          return 95;
        }
        return prev + Math.random() * 30;
      });
    }, 300);

    setTimeout(() => {
      setProcessingStatus(100);
      // Simulate AI findings based on Gemini analysis
      setFindings([
        { tooth: 'UL6', condition: 'periapical lesion', layer: 'apical', confidence: 0.98 },
        { tooth: 'UL6', condition: 'vertical bone loss', layer: 'perio', confidence: 0.95 },
        { tooth: 'UL6', condition: 'failed RCT', layer: 'post visible', confidence: 0.92 },
      ]);
      clearInterval(interval);
    }, 2000);
  };

  // Process dictation with NLP-like pattern matching
  const processDictation = (text) => {
    const treatments = [];
    
    // Detect treatments from text
    if (text.match(/filling|composite|restoration/i)) {
      const fillingCount = text.match(/(\d+)\s*(filling|restoration|composite)/i)?.[1] || 
                          (text.match(/UR|UL|LR|LL/g) || []).length || 3;
      treatments.push({ 
        tooth: 'Multiple', 
        treatment: 'filling', 
        count: parseInt(fillingCount),
        category: parseInt(fillingCount) >= 3 ? 'Band 2b' : 'Band 2a'
      });
    }
    
    if (text.match(/molar.*rct|molar.*root canal|rct.*molar|46|47|16|17|26|27|36|37/i)) {
      treatments.push({ 
        tooth: 'Molar', 
        treatment: 'molar_rct', 
        count: 1,
        category: 'Band 2c'
      });
    } else if (text.match(/root canal|rct|endodontic|endo/i) && !text.match(/molar/i)) {
      treatments.push({ 
        tooth: 'Anterior/Premolar', 
        treatment: 'rct', 
        count: 1,
        category: 'Band 2b'
      });
    }
    
    if (text.match(/extract|extraction|exodont|remove.*tooth/i)) {
      const extractCount = text.match(/(\d+)\s*(extract|tooth|teeth)/i)?.[1] || 1;
      treatments.push({ 
        tooth: 'Multiple', 
        treatment: 'extraction', 
        count: parseInt(extractCount),
        category: 'Band 2a/2b'
      });
    }

    if (text.match(/srp|scaling.*root|root.*plan|perio.*therapy|perio.*treatment|gum.*disease/i)) {
      treatments.push({ 
        tooth: 'Full mouth', 
        treatment: 'srp', 
        count: 1,
        category: 'Band varies'
      });
    }

    // Complex pathway detection
    if (text.match(/five|6|seven|8|multiple|several/i) && text.match(/caries|cavity|decay|lesion/i)) {
      treatments.push({
        tooth: 'Multiple (5+)',
        treatment: 'complex_pathway',
        count: 1,
        category: 'Complex Pathway 1 - £284'
      });
    }

    setDetectedTreatments(treatments);
    calculateUDABand(treatments);
  };

  // Calculate UDA Band based on treatments
  const calculateUDABand = (treatments) => {
    let bandScore = 0;
    let band = 'Band 1';
    let tariff = 'Standard UDA';
    let reasoning = '';

    // Start reasoning with appointment context if available
    if (activeAppointment) {
      reasoning = `Initial: ${activeAppointment.initialBandEstimate} (${activeAppointment.treatment} from day list). `;
    }

    for (const t of treatments) {
      if (t.treatment === 'molar_rct') {
        bandScore = Math.max(bandScore, 5);
        reasoning += 'Dictation: Molar RCT detected → Band 2c (highest priority override)';
      } else if (t.treatment === 'complex_pathway') {
        band = 'Complex Pathway 1';
        tariff = '£284 Fixed Tariff (6-month episode)';
        reasoning += '≥5 carious teeth into dentine detected → Complex Pathway qualification';
        setUdaBand({ band, tariff, reasoning, logic: 'Complex Pathway algorithm applied' });
        return;
      } else if (t.treatment === 'rct') {
        bandScore = Math.max(bandScore, 4);
        reasoning += 'Dictation: RCT detected → Band 2b';
      } else if (t.treatment === 'filling' && t.count >= 3) {
        bandScore = Math.max(bandScore, 3);
        reasoning += `Dictation: ${t.count} fillings → Band 2b`;
      } else if (t.treatment === 'filling' && t.count <= 2) {
        bandScore = Math.max(bandScore, 2);
        if (!reasoning.includes('fillings')) reasoning += `Dictation: ${t.count} fillings → Band 2a`;
      } else if (t.treatment === 'extraction' && t.count >= 3) {
        bandScore = Math.max(bandScore, 3);
        reasoning += `Dictation: ${t.count} extractions → Band 2b`;
      } else if (t.treatment === 'srp') {
        bandScore = Math.max(bandScore, 2);
        reasoning += 'Dictation: SRP detected → Band 2a';
      }
    }

    // Add X-ray findings to reasoning if present
    if (findings.length > 0) {
      reasoning += ` X-ray confirms: ${findings.map(f => f.condition).join(', ')}.`;
    }

    // Assign band based on highest score
    switch (bandScore) {
      case 5:
        band = 'Band 2c';
        tariff = 'Highest Band 2 UDA Value';
        break;
      case 4:
        band = 'Band 2b';
        tariff = 'Higher UDA Value (RCT detected)';
        break;
      case 3:
        band = 'Band 2b';
        tariff = 'Higher UDA Value';
        break;
      case 2:
        band = 'Band 2a';
        tariff = 'Standard UDA Value';
        break;
      case 1:
        band = 'Band 1 / Emergency';
        tariff = '£75 Fixed Tariff (Emergency)';
        break;
      default:
        band = 'Band 1';
    }

    setUdaBand({
      band,
      tariff,
      reasoning: reasoning || 'Treatment analysis complete',
      logic: 'Highest-band override applied'
    });

    // Generate draft notes
    const notesList = treatments.map(t => 
      `${t.treatment.replace('_', ' ').toUpperCase()} on ${t.tooth}`
    ).join('; ');
    
    setClinicalNotes(`S: Patient presents with findings noted on radiograph. O: ${findings.length > 0 ? `Radiographic analysis shows: ${findings.map(f => f.condition).join(', ')}.` : 'Radiographic assessment complete.'} A: ${notesList}. P: Proceed with identified treatment plan as documented.`);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setXrayImage(e.target.result);
        processXray(file);
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePasteExample = (phraseText) => {
    setDictation(phraseText);
    processDictation(phraseText);
    setShowPracticeExamples(false);
  };

  const handleDayListUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setDayListProcessingStatus(0);
      try {
        const result = await parseDayListFile(file, (progress) => {
          setDayListProcessingStatus(Math.round(progress * 100));
        });

        if (result.success && result.appointments.length > 0) {
          setDayListData(result);
          setAppointmentList(result.appointments);

          // Auto-select next appointment
          const nextAppt = findNextAppointment(result.appointments);
          if (nextAppt) {
            selectAppointment(nextAppt);
          }
        } else {
          alert(`Failed to parse day list: ${result.message}`);
        }
      } catch (error) {
        alert(`Error processing day list: ${error.message}`);
      }
      setDayListProcessingStatus(0);
    }
  };

  const selectAppointment = (appointment) => {
    const initialBand = estimateInitialBand(appointment.treatment);
    setActiveAppointment({
      ...appointment,
      initialBandEstimate: initialBand,
      sessionStartedAt: new Date().toISOString()
    });
    setShowAppointmentDropdown(false);
  };

  const clearDayList = () => {
    setDayListData(null);
    setActiveAppointment(null);
    setAppointmentList([]);
    setShowAppointmentDropdown(false);
  };

  const generateUnifiedContextJSON = () => {
    return {
      metadata: {
        timestamp: new Date().toISOString(),
        session_id: activeAppointment?.id || 'no_session'
      },
      appointment_context: activeAppointment ? {
        source: 'DayList_OCR_Import',
        patient_name: activeAppointment.patientName,
        scheduled_time: activeAppointment.time,
        scheduled_treatment: activeAppointment.treatment,
        initial_band_estimate: activeAppointment.initialBandEstimate
      } : null,
      leveret_frontend_data: {
        annotated_findings: findings.map(f => ({
          tooth_id: f.tooth,
          finding: f.condition,
          severity: f.layer,
          confidence: f.confidence
        }))
      },
      dictation_input: {
        raw_transcript: dictation,
        detected_intent: detectedTreatments[0]?.treatment || 'unknown',
        treatment_count: detectedTreatments.reduce((sum, t) => sum + t.count, 0)
      },
      uda_inference_logic: udaBand ? {
        calculated_band: udaBand.band,
        reasoning_path: udaBand.reasoning,
        uda_value: parseFloat(udaBand.tariff) || 0,
        confidence: 0.94
      } : null
    };
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      setIsRecording(true);

      mediaRecorder.start();
      mediaRecorder.onstop = () => {
        setIsRecording(false);
      };
    } catch (err) {
      console.error('Microphone error:', err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex justify-between items-start">
          <div>
            <h1 className="text-4xl font-bold text-slate-900 mb-2">Leveret Viewer</h1>
            <p className="text-slate-600">NHS 2026 UDA-Compliant X-Ray Analysis & Clinical Decision Support</p>
          </div>
          {activeAppointment && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 flex items-center gap-2">
              <span className="text-2xl">👤</span>
              <div className="text-sm">
                <p className="font-semibold text-slate-900">{activeAppointment.patientName}</p>
                <p className="text-slate-600">{activeAppointment.time} | {activeAppointment.treatment}</p>
              </div>
              <button
                onClick={clearDayList}
                className="ml-2 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-6">
          {/* Left Panel - X-Ray Viewer */}
          <div className="col-span-2 space-y-6">
            {/* X-Ray Upload Section */}
            <div className="bg-white rounded-2xl shadow-lg p-6 border border-slate-100">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold text-slate-900">X-Ray Analysis</h2>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-full flex items-center gap-2 transition-colors"
                >
                  <Upload size={18} />
                  Upload Dental X-Ray
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />

              {/* Model Status */}
              <div className="bg-slate-50 rounded-lg p-4 mb-4">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-sm font-medium text-slate-700">
                    Model: <span className="text-green-600">Periapical Model Detection</span>
                  </span>
                  <span className="bg-yellow-100 text-yellow-800 px-2 py-1 rounded text-xs font-semibold">Modified</span>
                  <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs font-semibold">
                    Status: processing — {processingStatus}%
                  </span>
                </div>
              </div>

              {/* X-Ray Display */}
              {xrayImage ? (
                <div className="bg-black rounded-lg p-4 mb-4">
                  <img src={xrayImage} alt="X-Ray" className="w-full h-auto rounded" />
                </div>
              ) : (
                <div className="bg-slate-100 rounded-lg h-96 flex items-center justify-center text-slate-400 mb-4">
                  <div className="text-center">
                    <Upload size={48} className="mx-auto mb-2 opacity-50" />
                    <p>Upload an X-ray to begin analysis</p>
                  </div>
                </div>
              )}
            </div>

            {/* Day List Import Section */}
            <div className="bg-white rounded-2xl shadow-lg p-6 border border-slate-100">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold text-slate-900">Day List Import</h2>
                <button
                  onClick={() => dayListInputRef.current?.click()}
                  className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-full flex items-center gap-2 transition-colors"
                >
                  <Upload size={18} />
                  Import Schedule
                </button>
              </div>
              <input
                ref={dayListInputRef}
                type="file"
                accept=".pdf,.txt,.csv,.png,.jpg,.jpeg,.gif,.webp"
                onChange={handleDayListUpload}
                className="hidden"
              />

              {dayListProcessingStatus > 0 && dayListProcessingStatus < 100 && (
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-slate-700">Processing...</span>
                    <span className="text-sm text-slate-600">{dayListProcessingStatus}%</span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2">
                    <div
                      className="bg-blue-500 h-2 rounded-full transition-all"
                      style={{ width: `${dayListProcessingStatus}%` }}
                    />
                  </div>
                </div>
              )}

              {appointmentList.length > 0 && (
                <div className="space-y-3">
                  <div className="relative">
                    <button
                      onClick={() => setShowAppointmentDropdown(!showAppointmentDropdown)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2 text-left flex items-center justify-between hover:bg-slate-100 transition-colors"
                    >
                      <span className="text-sm font-medium text-slate-700">
                        {activeAppointment ? `${activeAppointment.time} - ${activeAppointment.patientName}` : 'Select appointment'}
                      </span>
                      <ChevronDown size={18} className={`text-slate-600 transition-transform ${showAppointmentDropdown ? 'rotate-180' : ''}`} />
                    </button>

                    {showAppointmentDropdown && (
                      <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-lg shadow-lg z-10 max-h-48 overflow-y-auto">
                        {appointmentList.map((appt, idx) => (
                          <button
                            key={idx}
                            onClick={() => selectAppointment(appt)}
                            className="w-full text-left px-4 py-2 hover:bg-blue-50 border-b border-slate-100 last:border-b-0 transition-colors text-sm"
                          >
                            <p className="font-medium text-slate-900">{appt.time} - {appt.patientName}</p>
                            <p className="text-xs text-slate-600">{appt.treatment}</p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {activeAppointment && (
                    <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                      <p className="text-xs text-slate-600 font-semibold uppercase mb-2">Active Appointment</p>
                      <div className="space-y-1 text-sm">
                        <p><span className="font-medium text-slate-900">Patient:</span> {activeAppointment.patientName}</p>
                        <p><span className="font-medium text-slate-900">Time:</span> {activeAppointment.time}</p>
                        <p><span className="font-medium text-slate-900">Treatment:</span> {activeAppointment.treatment}</p>
                        <p><span className="font-medium text-slate-900">Initial Band:</span> <span className="bg-orange-100 text-orange-800 px-2 py-0.5 rounded text-xs">{activeAppointment.initialBandEstimate}</span></p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {!dayListData && (
                <div className="text-center py-8 text-slate-400">
                  <Upload size={32} className="mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Import a day list (PDF, image, or CSV)</p>
                  <p className="text-xs mt-1">Formats: "HH:MM, Patient Name, Treatment"</p>
                </div>
              )}
            </div>

            {/* Findings Grid */}
            {findings.length > 0 && (
              <div className="bg-white rounded-2xl shadow-lg p-6 border border-slate-100">
                <h3 className="text-lg font-semibold text-slate-900 mb-4">AI Detected Findings</h3>
                <div className="space-y-2">
                  {findings.map((finding, i) => (
                    <div key={i} className="bg-gradient-to-r from-red-50 to-red-100 rounded-lg p-4 border border-red-200">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold text-slate-900">{finding.condition.toUpperCase()}</p>
                          <p className="text-sm text-slate-700">Tooth {finding.tooth}</p>
                        </div>
                        <span className="bg-red-500 text-white text-xs px-2 py-1 rounded">
                          {Math.round(finding.confidence * 100)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Panel - UDA Billing & Dictation */}
          <div className="space-y-6">
            {/* Dictation Section */}
            <div className="bg-white rounded-2xl shadow-lg p-6 border border-slate-100">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <Mic size={20} className="text-blue-600" />
                  Clinical Dictation
                </h3>
                <button
                  onClick={() => setShowPracticeExamples(!showPracticeExamples)}
                  className="text-xs bg-blue-50 text-blue-600 hover:bg-blue-100 px-2 py-1 rounded flex items-center gap-1 transition-colors"
                >
                  <BookOpen size={14} />
                  Practice Phrases
                </button>
              </div>

              {/* Practice Phrases Dropdown */}
              {showPracticeExamples && (
                <div className="bg-blue-50 rounded-lg p-4 mb-4 border border-blue-200 max-h-96 overflow-y-auto">
                  <p className="text-xs font-semibold text-blue-900 mb-3">Select a practice phrase to load:</p>
                  <div className="space-y-2">
                    {Object.entries(practicePhrasesDB).map(([key, category]) => (
                      <div key={key}>
                        <p className="text-xs font-bold text-slate-700 mb-1">{category.icon} {category.title}</p>
                        {category.phrases.map((phrase, idx) => (
                          <button
                            key={idx}
                            onClick={() => handlePasteExample(phrase)}
                            className="w-full text-left text-xs bg-white hover:bg-blue-100 p-2 rounded mb-1 border border-blue-100 transition-colors text-slate-700 line-clamp-2"
                          >
                            "{phrase.substring(0, 50)}..."
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={isRecording ? stopRecording : startRecording}
                className={`w-full px-4 py-3 rounded-lg font-semibold flex items-center justify-center gap-2 transition-colors mb-4 ${
                  isRecording
                    ? 'bg-red-500 hover:bg-red-600 text-white'
                    : 'bg-blue-500 hover:bg-blue-600 text-white'
                }`}
              >
                {isRecording ? (
                  <>
                    <MicOff size={18} />
                    Stop Recording
                  </>
                ) : (
                  <>
                    <Mic size={18} />
                    Start Recording
                  </>
                )}
              </button>

              {dictation && (
                <div className="bg-slate-50 rounded-lg p-4 text-sm text-slate-700 max-h-32 overflow-y-auto mb-4 border border-slate-200 font-mono">
                  "{dictation}"
                </div>
              )}
            </div>

            {/* UDA Band Decision */}
            {udaBand && (
              <div className="bg-white rounded-2xl shadow-lg p-6 border border-slate-100">
                <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                  <Zap size={20} className="text-green-600" />
                  UDA Band Decision
                </h3>

                <div className="space-y-4">
                  {/* Band Display */}
                  <div className={`rounded-lg p-4 text-center font-bold text-white ${
                    udaBand.band.includes('2c') ? 'bg-gradient-to-r from-purple-600 to-purple-700' :
                    udaBand.band.includes('2b') ? 'bg-gradient-to-r from-blue-600 to-blue-700' :
                    udaBand.band.includes('Complex') ? 'bg-gradient-to-r from-green-600 to-green-700' :
                    'bg-gradient-to-r from-orange-600 to-orange-700'
                  }`}>
                    <p className="text-sm opacity-90 mb-1">Recommended Band</p>
                    <p className="text-2xl">{udaBand.band}</p>
                  </div>

                  {/* Tariff Info */}
                  <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                    <p className="text-xs text-slate-600 font-semibold uppercase mb-2">Remuneration</p>
                    <p className="text-lg font-bold text-slate-900">{udaBand.tariff}</p>
                  </div>

                  {/* Logic */}
                  <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                    <p className="text-xs text-slate-600 font-semibold uppercase mb-1">Logic Applied</p>
                    <p className="text-sm text-slate-700">{udaBand.reasoning}</p>
                  </div>

                  {/* Detected Treatments */}
                  {detectedTreatments.length > 0 && (
                    <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                      <p className="text-xs text-slate-600 font-semibold uppercase mb-2">Inferred Actions</p>
                      <div className="space-y-2">
                        {detectedTreatments.map((t, i) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-slate-700">
                            <CheckCircle2 size={16} className="text-green-600 flex-shrink-0 mt-0.5" />
                            <div>
                              <span className="font-semibold capitalize">{t.treatment.replace('_', ' ')}</span>
                              {t.count > 1 && ` x${t.count}`}
                              {t.category && <div className="text-xs text-slate-500 mt-0.5">{t.category}</div>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button className="bg-green-500 hover:bg-green-600 text-white font-semibold px-4 py-3 rounded-lg transition-colors">
                Use as Report
              </button>
              <button
                onClick={() => {
                  const contextJson = generateUnifiedContextJSON();
                  alert(JSON.stringify(contextJson, null, 2));
                }}
                className="border-2 border-blue-400 text-blue-600 hover:bg-blue-50 font-semibold px-4 py-3 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm"
              >
                <FileText size={18} />
                Context JSON
              </button>
            </div>
          </div>
        </div>

        {/* Clinical Notes Section */}
        {clinicalNotes && (
          <div className="mt-6 bg-white rounded-2xl shadow-lg p-6 border border-slate-100">
            <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <FileText size={20} className="text-slate-600" />
              Draft Clinical Notes (SOAP Format)
            </h3>
            <div className="bg-slate-50 rounded-lg p-4 font-mono text-sm text-slate-700 leading-relaxed border border-slate-200">
              {clinicalNotes}
            </div>
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900">
              <strong>UDA 2026 Note:</strong> This draft reflects current NHS UDA 2026 structure with highest-band override logic. Band determination incorporates molar RCT priority and Complex Pathway qualification thresholds.
            </div>
          </div>
        )}

        {/* Reference Legend */}
        <div className="mt-8 bg-white rounded-2xl shadow-lg p-6 border border-slate-100">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">NHS 2026 UDA Band Reference</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
              <p className="font-semibold text-orange-900 mb-1">Band 2a</p>
              <p className="text-sm text-orange-800">1-2 fillings, simple extractions, SRP</p>
              <p className="text-xs text-orange-700 mt-1">Standard UDA Value</p>
            </div>
            <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
              <p className="font-semibold text-blue-900 mb-1">Band 2b</p>
              <p className="text-sm text-blue-800">3+ fillings, non-molar RCT, extractions</p>
              <p className="text-xs text-blue-700 mt-1">Higher UDA Value</p>
            </div>
            <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
              <p className="font-semibold text-purple-900 mb-1">Band 2c</p>
              <p className="text-sm text-purple-800">Molar root canal treatment</p>
              <p className="text-xs text-purple-700 mt-1">Highest Band 2 UDA Value</p>
            </div>
            <div className="bg-green-50 rounded-lg p-4 border border-green-200">
              <p className="font-semibold text-green-900 mb-1">Complex Pathway 1</p>
              <p className="text-sm text-green-800">≥5 carious teeth into dentine</p>
              <p className="text-xs text-green-700 mt-1">£284 Fixed Tariff (6 months)</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
