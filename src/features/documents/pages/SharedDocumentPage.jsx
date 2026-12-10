import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Icon from '../../../components/AppIcon';
import documentsService, { apiErrorMessage } from '../../../services/documents.service';
import { formatDate } from '../constants';
import { ensureFonts, normalizeDesign } from '../lib/design';
import { downloadDesignPdf } from '../lib/exportPdf';
import { safeImageSrc } from '../lib/sanitize';
import { DocumentViewer } from '../components/PageView';

/** Public page behind the emailed link (/d/:token). No login needed. */
const SharedDocumentPage = () => {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    ensureFonts();
    documentsService
      .shared(token)
      .then((d) => {
        setData(d);
        document.title = `${d.title}${d.companyName ? ` · ${d.companyName}` : ''}`;
      })
      .catch((err) => setError(apiErrorMessage(err, 'This document is no longer available')));
  }, [token]);

  const design = data ? normalizeDesign(data.design) : null;
  const vars = { ...(data?.variables || {}), __final: true };
  const logo = safeImageSrc(data?.companyLogo);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadDesignPdf(design, vars, data.title);
    } finally {
      setDownloading(false);
    }
  };

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-100 p-6 text-center">
        <Icon name="FileX" size={40} className="text-slate-400" />
        <h1 className="text-lg font-semibold text-slate-900">Document unavailable</h1>
        <p className="text-sm text-slate-600 max-w-sm">{error}. If you think this is a mistake, contact the person who sent it.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center gap-3">
          {logo ? (
            <img src={logo} alt="" className="h-8 w-auto max-w-[120px] object-contain" />
          ) : (
            <span className="h-8 w-8 rounded-lg bg-slate-900 text-white flex items-center justify-center"><Icon name="FileText" size={16} /></span>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold truncate">{data?.title || 'Loading…'}</p>
            {data && (
              <p className="text-xs text-slate-500 truncate">
                {data.companyName ? `${data.companyName} · ` : ''}Shared with {data.recipientName} on {formatDate(data.sentAt)}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={!data || downloading}
            onClick={download}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
          >
            <Icon name={downloading ? 'Loader2' : 'Download'} size={16} className={downloading ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Download PDF</span>
          </button>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-3 sm:px-4 py-6">
        {data?.message && (
          <div className="mx-auto mb-4 max-w-[860px] rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm whitespace-pre-line">{data.message}</div>
        )}
        {!data ? (
          <div className="py-24 flex justify-center text-slate-400"><Icon name="Loader2" size={26} className="animate-spin" /></div>
        ) : (
          <DocumentViewer design={design} vars={vars} maxWidth={860} />
        )}
      </main>
    </div>
  );
};

export default SharedDocumentPage;
