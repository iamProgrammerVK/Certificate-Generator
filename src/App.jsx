import React, { useState, useRef } from "react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import Draggable from "react-draggable";
import Papa from "papaparse";

// ===============================================================
// Wrapper Component to fix findDOMNode (React 18 Strict Mode)
// ===============================================================
const DraggableWrapper = React.forwardRef(function Wrapper(props, ref) {
  return (
    <div ref={ref} {...props}>
      {props.children}
    </div>
  );
});

// ===============================================================
// TEMPLATE LIST (keep your background images in public/templates/)
// ===============================================================
const templates = [
  { id: "black", name: "Black Border", file: "/templates/Black.jpeg" },
  { id: "black1", name: "Black Border With Text", file: "/templates/BlackWT.jpeg" },
  { id: "trend", name: "Modern", file: "/templates/Trend.jpeg" },
  { id: "trend1", name: "Modern With Text", file: "/templates/TrendWT.jpeg" },
  // { id: "modern3", name: "Modern Minimal 4", file: "/templates/modern-bg.jpg" },
];

export default function App() {
  const [view, setView] = useState("list");
  const [selected, setSelected] = useState(templates[0]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 p-6">
      <div className=" w-[100vw] max-w-[1400px] mx-auto">
        <h1 className="text-3xl font-bold mb-2 bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">Certificate Generator</h1>
        <p className="text-sm text-slate-600 mb-6">Choose template → Edit → CSV Import → Batch Generate</p>

        {view === "list" && (
          <TemplateList
            onSelect={(t) => {
              setSelected(t);
              setView("editor");
            }}
          />
        )}

        {view === "editor" && (
          <Editor template={selected} onBack={() => setView("list")} />
        )}
      </div>
    </div>
  );
}

// ===============================================================
// TEMPLATE LIST COMPONENT
// ===============================================================
function TemplateList({ onSelect }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
      {templates.map((t) => (
        <div key={t.id} className="bg-white p-4 rounded-xl shadow-md hover:shadow-xl transition-all duration-300 border border-slate-200 hover:border-indigo-300">
          <div className="h-44 bg-gradient-to-br from-slate-100 to-slate-200 rounded-lg overflow-hidden flex items-center justify-center">
            <img src={t.file} alt={t.name} className="h-full object-cover" />
          </div>

          <div className="flex justify-between items-center mt-4">
            <div>
              <div className="font-semibold text-slate-800">{t.name}</div>
              <div className="text-xs text-slate-500">Template ID: {t.id}</div>
            </div>
            <button
              onClick={() => onSelect(t)}
              className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg text-sm font-medium hover:from-indigo-700 hover:to-purple-700 transition-all duration-200 shadow-md hover:shadow-lg"
            >Edit</button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ===============================================================
// EDITOR SCREEN
// ===============================================================
function Editor({ template, onBack }) {
  const previewRef = useRef(null);

  // createBlock gives each block its own nodeRef to satisfy react-draggable
  const createBlock = (patch) => ({ nodeRef: React.createRef(), ...patch });

  const initialBlocks = [
    createBlock({ id: "heading", text: "Certificate of Completion", x: 360, y: 60, fontSize: 26, bold: true, align: "center" }),
    createBlock({ id: "name", text: "Full Name", x: 340, y: 200, fontSize: 40, bold: true, align: "center" }),
    createBlock({ id: "subtitle", text: "For Outstanding Achievement", x: 320, y: 270, fontSize: 20, align: "center" }),
    createBlock({ id: "desc", text: "This certificate is awarded to the above named for excellent performance.", x: 200, y: 330, fontSize: 14, width: 720, align: "center" }),
    createBlock({ id: "dateLabel", text: "Date", x: 60, y: 650, fontSize: 12, align: "left" }),
    createBlock({ id: "date", text: new Date().toLocaleDateString(), x: 60, y: 670, fontSize: 14, align: "left" }),
    createBlock({ id: "sigLabel", text: "Signature", x: 920, y: 650, fontSize: 12, align: "right" }),
    createBlock({ id: "sig", text: "Director", x: 920, y: 670, fontSize: 16, align: "right" }),
  ];

  const [blocks, setBlocks] = useState(initialBlocks);
  const [selectedId, setSelectedId] = useState(initialBlocks[0]?.id ?? null);

  const updateBlock = (id, patch) => setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  const addBlock = () => {
    const id = "blk_" + Date.now();
    const newBlock = createBlock({ id, text: "New Text", x: 200, y: 200, fontSize: 16, align: "left" });
    setBlocks((s) => [...s, newBlock]);
    setSelectedId(id);
  };

  const deleteBlock = (id) => {
    setBlocks((s) => s.filter((b) => b.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  // EXPORT PNG
  const exportPNG = async () => {
    if (!previewRef.current) return;
    const canvas = await html2canvas(previewRef.current, { 
      scale: 2,
      backgroundColor: null,
      logging: false
    });
    const link = document.createElement("a");
    link.download = "certificate.png";
    link.href = canvas.toDataURL();
    link.click();
  };

  // EXPORT PDF
  const exportPDF = async () => {
    if (!previewRef.current) return;
    const canvas = await html2canvas(previewRef.current, { 
      scale: 2,
      backgroundColor: null,
      logging: false
    });
    const img = canvas.toDataURL("image/png");
    const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [canvas.width, canvas.height] });
    pdf.addImage(img, "PNG", 0, 0, canvas.width, canvas.height);
    pdf.save("certificate.pdf");
  };

  // CSV IMPORT + BATCH GENERATION (expects column names equal to block ids)
  const importCSV = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: ({ data }) => batchGenerate(data),
      error: (err) => alert(`CSV parse error: ${err}`),
    });
  };

  const batchGenerate = async (rows) => {
    if (!rows || !rows.length) return alert("No rows found in CSV.");
    alert(`Generating ${rows.length} certificates...`);

    for (const row of rows) {
      // Apply CSV values to a copy then render
      const applyRow = (r) => {
        setBlocks((prev) => prev.map((b) => (r[b.id] ? { ...b, text: r[b.id] } : b)));
      };

      applyRow(row);

      // wait state update to flush
      await new Promise((r) => setTimeout(r, 250));

      if (!previewRef.current) continue;
      const canvas = await html2canvas(previewRef.current, { 
        scale: 2,
        backgroundColor: null,
        logging: false
      });
      const img = canvas.toDataURL("image/png");

      const link = document.createElement("a");
      const fileName = (row.name || row.name?.trim() || row.heading || row.id || "certificate").toString().replace(/[^a-z0-9]/gi, '_');
      link.download = `${fileName}.png`;
      link.href = img;
      link.click();

      // small delay to avoid browser blocking
      await new Promise((r) => setTimeout(r, 200));
    }
  };

  const selected = blocks.find((b) => b.id === selectedId) ?? blocks[0] ?? null;

  return (
    <div className="h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 flex flex-col overflow-hidden">
      <div className="w-full h-full flex flex-col p-3 lg:p-4">
        <div className="flex items-center gap-3 mb-3 flex-shrink-0">
          <button onClick={onBack} className="px-4 py-2 bg-white text-slate-700 rounded-lg hover:bg-slate-100 transition-all duration-200 shadow-sm hover:shadow-md border border-slate-300 font-medium">← Back</button>

          <div className="ml-auto flex gap-2 flex-wrap">
            <button onClick={addBlock} className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg hover:from-emerald-600 hover:to-teal-700 transition-all duration-200 shadow-md hover:shadow-lg font-medium">Add Text</button>
            <label className="px-4 py-2 bg-gradient-to-r from-amber-400 to-orange-500 text-white rounded-lg cursor-pointer hover:from-amber-500 hover:to-orange-600 transition-all duration-200 shadow-md hover:shadow-lg font-medium">
              CSV
              <input type="file" accept=".csv" onChange={importCSV} className="hidden" />
            </label>
            <button onClick={exportPNG} className="px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-lg hover:from-green-600 hover:to-emerald-700 transition-all duration-200 shadow-md hover:shadow-lg font-medium">PNG</button>
            <button onClick={exportPDF} className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all duration-200 shadow-md hover:shadow-lg font-medium">PDF</button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[70%_30%] gap-3 lg:gap-4 flex-1 min-h-0">
          {/* LEFT SIDE - PREVIEW */}
          <div className="w-full min-w-0 flex flex-col">
            <div className="bg-white rounded-xl shadow-xl border-2 border-slate-200 flex-1 min-h-0 flex items-center justify-center p-4">
              <div 
                className="mx-auto"
                style={{
                  transform: "scale(0.65)",
                  transformOrigin: "center center"
                }}
              >
                <div
                  ref={previewRef}
                  style={{ 
                    width: 1123, 
                    height: 794, 
                    position: "relative"
                  }}
                >
            {/* background image */}
            <img src={template.file} alt="certificate-bg" className="absolute inset-0 w-full h-full object-cover" />

            {/* draggable text blocks */}
            {blocks.map((b) => (
              <Draggable
                key={b.id}
                nodeRef={b.nodeRef}
                bounds="parent"
                position={{ x: b.x, y: b.y }}
                onStop={(e, d) => updateBlock(b.id, { x: d.x, y: d.y })}
              >
                <DraggableWrapper
                  ref={b.nodeRef}
                  onMouseDown={() => setSelectedId(b.id)}
                  className={`absolute cursor-move px-1 rounded transition-all ${selectedId === b.id ? "outline-2 outline-indigo-500 outline-dashed shadow-lg" : "hover:outline hover:outline-1 hover:outline-slate-300"}`}
                  style={{ 
                    width: b.width ? `${b.width}px` : "auto",
                    maxWidth: b.width ? `${b.width}px` : "none"
                  }}
                >
                  <div
                    style={{
                      fontSize: b.fontSize,
                      fontWeight: b.bold ? "700" : "400",
                      pointerEvents: "none",
                      textAlign: b.align || "left",
                      width: b.width ? "100%" : "auto",
                      whiteSpace: "pre-wrap",
                      wordWrap: "break-word",
                      display: "block"
                    }}
                  >
                    {b.text}
                  </div>
                </DraggableWrapper>
              </Draggable>
            ))}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT PANEL - EDIT CONTROLS */}
          <div className="w-full min-w-[300px] flex flex-col min-h-0">
            <div className="bg-gradient-to-br from-white to-indigo-50/30 p-4 rounded-xl shadow-xl border-2 border-indigo-200 flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-shrink-0">
                <h2 className="font-bold text-xl mb-3 pb-3 border-b-2 border-indigo-300 bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">Edit Text</h2>

                <div className="bg-gradient-to-br from-indigo-50 to-purple-50 p-3 rounded-lg border border-indigo-200 mb-3">
                  <label className="block text-sm font-bold mb-2 text-indigo-900">Selected Block</label>
                  <select
                    value={selectedId ?? ""}
                    onChange={(e) => setSelectedId(e.target.value)}
                    className="w-full border-2 border-indigo-300 rounded-lg px-3 py-2.5 text-sm font-medium bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none transition-all"
                  >
                    {blocks.map((b) => (
                      <option key={b.id} value={b.id}>{b.id}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1">
                {selected ? (
                <>
                  <div>
                    <label className="block text-sm font-bold mb-2 text-slate-700">Text</label>
                    <textarea
                      value={selected.text}
                      onChange={(e) => updateBlock(selected.id, { text: e.target.value })}
                      className="w-full border-2 border-indigo-200 rounded-lg p-3 h-20 text-sm resize-y focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none transition-all bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-bold mb-2 text-slate-700">Font Size</label>
                      <input
                        type="number"
                        value={selected.fontSize}
                        onChange={(e) => updateBlock(selected.id, { fontSize: Number(e.target.value) })}
                        className="border-2 border-indigo-200 rounded-lg px-3 py-2.5 w-full text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none transition-all bg-white"
                        min="8"
                        max="200"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-bold mb-2 text-slate-700">Bold</label>
                      <select
                        value={selected.bold ? "true" : "false"}
                        onChange={(e) => updateBlock(selected.id, { bold: e.target.value === "true" })}
                        className="border-2 border-indigo-200 rounded-lg px-3 py-2.5 w-full text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none transition-all bg-white"
                      >
                        <option value="true">Yes</option>
                        <option value="false">No</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-bold mb-2 text-slate-700">Text Alignment</label>
                    <select
                      value={selected.align || "left"}
                      onChange={(e) => updateBlock(selected.id, { align: e.target.value })}
                      className="border-2 border-indigo-200 rounded-lg px-3 py-2.5 w-full text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none transition-all bg-white"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-bold mb-2 text-slate-700">Max Width (optional)</label>
                    <input
                      type="number"
                      value={selected.width || ""}
                      onChange={(e) => updateBlock(selected.id, { width: e.target.value ? Number(e.target.value) : undefined })}
                      className="border-2 border-indigo-200 rounded-lg px-3 py-2.5 w-full text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none transition-all bg-white"
                      min="0"
                      placeholder="Leave empty for auto width"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-bold mb-2 text-slate-700">X Position</label>
                      <input
                        type="number"
                        value={selected.x}
                        onChange={(e) => updateBlock(selected.id, { x: Number(e.target.value) })}
                        className="border-2 border-indigo-200 rounded-lg px-3 py-2.5 w-full text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none transition-all bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold mb-2 text-slate-700">Y Position</label>
                      <input
                        type="number"
                        value={selected.y}
                        onChange={(e) => updateBlock(selected.id, { y: Number(e.target.value) })}
                        className="border-2 border-indigo-200 rounded-lg px-3 py-2.5 w-full text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none transition-all bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button onClick={() => deleteBlock(selected.id)} className="flex-1 px-4 py-2.5 bg-gradient-to-r from-red-500 to-rose-600 text-white rounded-lg hover:from-red-600 hover:to-rose-700 transition-all duration-200 shadow-md hover:shadow-lg font-medium">Delete</button>
                    <button onClick={() => setSelectedId(blocks[0]?.id)} className="flex-1 px-4 py-2.5 bg-gradient-to-r from-slate-400 to-slate-500 text-white rounded-lg hover:from-slate-500 hover:to-slate-600 transition-all duration-200 shadow-md hover:shadow-lg font-medium">Select First</button>
                  </div>
                </>
                ) : (
                  <div className="text-sm text-slate-500">No block selected</div>
                )}

                <div className="text-xs text-slate-600 mt-4 pt-4 border-t-2 border-indigo-200 bg-gradient-to-br from-indigo-50/50 to-purple-50/50 p-3 rounded-lg">
                  <p className="font-bold mb-2 text-indigo-800">💡 Tips:</p>
                  <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-700">
                    <li>Drag blocks on the preview to move them</li>
                    <li>Fine-tune X/Y values for precise positioning</li>
                    <li>Set width for multi-line text alignment</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
