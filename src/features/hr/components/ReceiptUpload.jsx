import React, { useRef, useState } from 'react';
import { uploadFile } from '../../../services/hr.service';
import { Btn, errMsg } from '../ui';

/** Uploads a receipt or proof (image or PDF, up to 10 MB) and reports its URL. */
export const ReceiptUpload = ({ value, onChange, disabled, label = 'Attach receipt' }) => {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <div className="flex items-center gap-2">
      <input ref={ref} type="file" accept="image/*,application/pdf" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        if (f.size > 10 * 1024 * 1024) { setError('File is over 10 MB'); return; }
        setBusy(true); setError('');
        try {
          const url = await uploadFile(f);
          if (!url) throw new Error('Upload failed');
          onChange(url);
        } catch (err) { setError(errMsg(err, 'Upload failed')); } finally { setBusy(false); }
      }} />
      {!disabled && <Btn icon="Paperclip" loading={busy} onClick={() => ref.current?.click()}>{value ? 'Replace' : label}</Btn>}
      {value && <a href={value} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">View</a>}
      {error && <span className="text-xs text-rose-600">{error}</span>}
    </div>
  );
};

export default ReceiptUpload;
