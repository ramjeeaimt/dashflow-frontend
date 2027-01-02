import React, { useEffect, useRef, useState } from "react";
import { FileText, Upload, Trash2, Eye, Download, X, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import apiClient from "../../../api/client";
import { API_ENDPOINTS } from "../../../api/endpoints";

const formatBytes = (bytes) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const isPdfDoc = (doc) =>
  doc?.mimeType === "application/pdf" || /\.pdf$/i.test(doc?.name || "");

const isImageDoc = (doc) =>
  doc?.mimeType?.startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(doc?.name || "");

const ProjectAttachmentsSection = ({ projectId, attachments = [], canEdit = true, onUpdated }) => {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewSrc, setPreviewSrc] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);

  useEffect(() => {
    let objectUrl = "";
    let cancelled = false;

    if (!previewDoc) {
      setPreviewSrc("");
      setPreviewLoading(false);
      return;
    }

    if (isImageDoc(previewDoc)) {
      setPreviewSrc(previewDoc.url);
      setPreviewLoading(false);
      return;
    }

    if (isPdfDoc(previewDoc)) {
      setPreviewLoading(true);
      fetch(previewDoc.url)
        .then((res) => {
          if (!res.ok) throw new Error("Failed to load PDF");
          return res.blob();
        })
        .then((blob) => {
          if (cancelled) return;
          const pdfBlob = new Blob([blob], { type: "application/pdf" });
          objectUrl = URL.createObjectURL(pdfBlob);
          setPreviewSrc(objectUrl);
        })
        .catch(() => {
          if (!cancelled) {
            setPreviewSrc(`https://docs.google.com/gview?url=${encodeURIComponent(previewDoc.url)}&embedded=true`);
          }
        })
        .finally(() => {
          if (!cancelled) setPreviewLoading(false);
        });
    } else {
      setPreviewSrc(`https://docs.google.com/gview?url=${encodeURIComponent(previewDoc.url)}&embedded=true`);
      setPreviewLoading(false);
    }

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [previewDoc]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiClient.post(
        `${API_ENDPOINTS.PROJECTS.BASE}/${projectId}/attachments`,
        formData,
        { headers: { "Content-Type": "multipart/form-data" } },
      );
      const updated = res.data?.data || res.data;
      toast.success(`Uploaded ${file.name}`);
      if (onUpdated) onUpdated(updated);
    } catch (err) {
      console.error("Attachment upload error:", err);
      toast.error(err?.response?.data?.message || "Failed to upload file");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleDelete = async (attachmentId) => {
    setDeletingId(attachmentId);
    try {
      const res = await apiClient.delete(
        `${API_ENDPOINTS.PROJECTS.BASE}/${projectId}/attachments/${attachmentId}`,
      );
      const updated = res.data?.data || res.data;
      toast.success("Document removed");
      if (previewDoc?.id === attachmentId) setPreviewDoc(null);
      if (onUpdated) onUpdated(updated);
    } catch (err) {
      console.error("Attachment delete error:", err);
      toast.error("Failed to remove document");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <>
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText size={15} className="text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">
              Project Documents & PDFs ({attachments.length})
            </h3>
          </div>
          {canEdit && (
            <>
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.doc,.docx,.xlsx,.csv,.png,.jpg,.jpeg"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-white text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
              >
                {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                {uploading ? "Uploading..." : "Upload PDF / Doc"}
              </button>
            </>
          )}
        </div>

        {attachments.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2">
            No documents uploaded yet. Upload invoices, work agreements, or specs.
          </p>
        ) : (
          <div className="space-y-2">
            {attachments.map((doc) => (
              <div
                key={doc.id}
                onClick={() => setPreviewDoc(doc)}
                className="flex items-center justify-between gap-3 p-2.5 rounded-md border border-border bg-muted/40 hover:bg-muted/70 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText size={15} className="text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{doc.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {formatBytes(doc.size)}
                      {doc.uploadedAt ? ` · ${new Date(doc.uploadedAt).toLocaleDateString()}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(doc)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-card text-[11px] font-semibold text-primary hover:bg-muted cursor-pointer"
                  >
                    <Eye size={12} /> View
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      disabled={deletingId === doc.id}
                      onClick={() => handleDelete(doc.id)}
                      className="p-1.5 rounded text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                      title="Delete document"
                    >
                      {deletingId === doc.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {previewDoc && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="bg-card border border-border rounded-xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3 bg-card">
              <div className="flex items-center gap-2 min-w-0">
                <FileText size={16} className="text-primary shrink-0" />
                <span className="text-sm font-bold text-foreground truncate">{previewDoc.name}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewDoc.url}
                  download={previewDoc.name}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-muted/50 text-xs font-semibold text-foreground hover:bg-muted"
                >
                  <Download size={13} /> Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                  aria-label="Close document preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-muted/30 flex items-center justify-center overflow-hidden">
              {previewLoading ? (
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <Loader2 size={24} className="animate-spin text-primary" />
                  <span className="text-xs font-medium">Loading document...</span>
                </div>
              ) : isImageDoc(previewDoc) ? (
                <img src={previewSrc} alt={previewDoc.name} className="max-w-full max-h-full object-contain p-4" />
              ) : previewSrc ? (
                <iframe
                  title={previewDoc.name}
                  src={previewSrc}
                  className="w-full h-full border-0 bg-white"
                />
              ) : null}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ProjectAttachmentsSection;
