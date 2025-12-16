import { useEffect, useState } from "react";
import {
  Upload,
  FileText,
  CheckCircle,
  XCircle,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";

/* ============================
   UTILITIES
============================ */
// Hash PDF using browser crypto
async function hashFileSHA256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

// Load CSV hashes from public folder
async function loadKnownHashes(): Promise<Set<string>> {
  const res = await fetch("/pdf_hashes.csv");
  const text = await res.text();
  const lines = text.split("\n").slice(1); // skip header
  const hashSet = new Set<string>();
  for (const line of lines) {
    const cols = line.split(",");
    if (cols.length >= 2) {
      hashSet.add(cols[1].trim());
    }
  }
  return hashSet;
}

/* ============================
   COMPONENT
============================ */
export default function Home() {
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [knownHashes, setKnownHashes] = useState<Set<string>>(new Set());

  // Load CSV hashes ONCE
  useEffect(() => {
    loadKnownHashes()
      .then(setKnownHashes)
      .catch(err => console.error("Failed to load CSV:", err));
  }, []);

  const handleCheck = async () => {
    if (!files.length) return;
    setLoading(true);
    setResults([]);
    const output = [];
    for (const file of files) {
      if (file.type !== "application/pdf") {
        output.push({
          filename: file.name,
          status: "invalid",
        });
        continue;
      }
      const hash = await hashFileSHA256(file);
      output.push({
        filename: file.name,
        status: knownHashes.has(hash) ? "duplicate" : "uploaded",
      });
    }
    setResults(output);
    setLoading(false);
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    setFiles(Array.from(e.target.files));
    setResults([]);
    e.currentTarget.value = "";
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length > 0) {
      setFiles(Array.from(e.dataTransfer.files));
      setResults([]);
    }
  };

  const removeFileAtIndex = (idx: number) => {
    setFiles(prev => prev.filter((_, i) => i !== idx));
  };

  const getStatusBadge = (status: string) => {
    if (status === "uploaded")
      return (
        <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-600 text-xs font-medium rounded-full flex items-center gap-1.5 whitespace-nowrap">
          <CheckCircle size={12} /> Not Duplicate
        </span>
      );
    if (status === "duplicate")
      return (
        <span className="px-2.5 py-1 bg-yellow-500/10 text-yellow-600 text-xs font-medium rounded-full flex items-center gap-1.5 whitespace-nowrap">
          <AlertTriangle size={12} /> Duplicate
        </span>
      );
    return (
      <span className="px-2.5 py-1 bg-red-500/10 text-red-600 text-xs font-medium rounded-full flex items-center gap-1.5 whitespace-nowrap">
        <XCircle size={12} /> Invalid File
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="backdrop-blur-md bg-black/5 border-b border-black/10 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-8 py-5">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 backdrop-blur-md bg-black text-white rounded-full flex items-center justify-center font-bold text-lg">
                P
              </div>
              <div>
                <div className="font-semibold text-black">PDF Duplicate Checker</div>
                <div className="text-xs text-gray-500">Client-side SHA-256 duplicate detection</div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Upload Form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Upload Area */}
            <div>
              <div
                onDrop={onDrop}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onClick={() => document.getElementById("pdfInput")?.click()}
                className={`backdrop-blur-md bg-black/5 border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                  dragOver ? "border-black bg-black/10" : "border-black/20 hover:border-black/40"
                }`}
              >
                <input
                  id="pdfInput"
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={onFileChange}
                  multiple
                />
                <Upload size={48} className={`mx-auto mb-4 ${dragOver ? "text-black" : "text-gray-400"}`} />
                <div className="text-lg font-semibold text-black mb-2">
                  {files.length === 0 ? "Drop PDFs here or click to browse" : `${files.length} file(s) selected`}
                </div>
                <div className="text-sm text-gray-500">
                  Select multiple PDF files to check for duplicates
                </div>
                {files.length > 0 && (
                  <div className="mt-4 max-h-40 overflow-auto">
                    {files.map((f, idx) => (
                      <div
                        key={`${f.name}-${f.size}-${idx}`}
                        className="flex items-center justify-between text-xs text-gray-700 bg-white/50 p-2 rounded-md mb-2"
                      >
                        <div className="truncate mr-2">{f.name}</div>
                        <div className="flex items-center gap-2">
                          <div className="text-[11px] text-gray-500">{(f.size / 1024).toFixed(0)} KB</div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFileAtIndex(idx);
                            }}
                            className="px-2 py-1 bg-red-500 text-white rounded-full text-[11px] hover:bg-red-600"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={handleCheck}
                  disabled={files.length === 0 || loading}
                  className="flex items-center gap-2 px-5 py-3 bg-black text-white rounded-full font-semibold text-sm hover:bg-gray-800 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed transition-all"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Checking...
                    </>
                  ) : (
                    <>
                      <Upload size={16} />
                      {files.length > 1 ? `Check ${files.length} files` : "Check Duplicates"}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFiles([]);
                    setResults([]);
                  }}
                  className="px-5 py-3 bg-white/50 border border-black/10 rounded-full font-semibold text-sm text-black hover:bg-white/80 transition-all"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Results */}
            {results.length > 0 && (
              <div className="backdrop-blur-md bg-black/5 border border-black/10 rounded-2xl p-6">
                <div className="flex justify-between items-center mb-5">
                  <h2 className="text-lg font-bold text-black">Check Results</h2>
                </div>
                <div className="space-y-3">
                  {results.map((r, i) => (
                    <div
                      key={i}
                      className="backdrop-blur-md bg-white/50 border border-black/10 rounded-xl p-4 hover:bg-white/80 transition-all"
                    >
                      <div className="flex items-start gap-3">
                        <FileText size={16} className="text-gray-400 flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <div
                            className="font-semibold text-black text-sm truncate"
                            title={r.filename}
                          >
                            {r.filename}
                          </div>
                        </div>
                        <div className="flex-shrink-0">
                          {getStatusBadge(r.status)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Info Panel */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 backdrop-blur-md bg-black/5 border border-black/10 rounded-2xl p-6">
              <h2 className="text-lg font-bold text-black mb-4">How It Works</h2>
              <div className="space-y-4 text-sm text-gray-600">
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                    <span className="text-emerald-600 font-bold">1</span>
                  </div>
                  <div>
                    <div className="font-semibold text-black mb-1">Select Files</div>
                    <div className="text-xs">Choose one or more PDF files to check</div>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-500/10 flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-600 font-bold">2</span>
                  </div>
                  <div>
                    <div className="font-semibold text-black mb-1">Hash & Compare</div>
                    <div className="text-xs">SHA-256 hash computed in browser, compared with CSV</div>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-purple-500/10 flex items-center justify-center flex-shrink-0">
                    <span className="text-purple-600 font-bold">3</span>
                  </div>
                  <div>
                    <div className="font-semibold text-black mb-1">View Results</div>
                    <div className="text-xs">See which files are duplicates or unique</div>
                  </div>
                </div>
              </div>
              <div className="mt-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl">
                <div className="text-xs text-blue-600">
                  <span className="font-semibold">Privacy:</span> All processing happens in your browser - no files uploaded to server
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}