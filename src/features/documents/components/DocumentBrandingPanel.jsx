import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import Icon from '../../../components/AppIcon';
import documentsService, { apiErrorMessage } from '../../../services/documents.service';
import uploadService from '../../upload/uploadService';
import { Btn } from './Modal';

const emptyForm = () => ({ name: '', logo: '', signature: '' });

const BrandCard = ({ brand, busy, onActivate, onDelete }) => (
  <div
    className={`rounded-xl border bg-card p-4 ${
      brand.isActive ? 'border-primary/50 ring-1 ring-primary/20' : 'border-border'
    }`}
  >
    <div className="flex items-start justify-between gap-3 mb-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{brand.name}</p>
        {brand.isActive ? (
          <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-medium text-primary">
            <Icon name="CheckCircle2" size={12} /> Active on all documents
          </span>
        ) : (
          <p className="mt-1 text-[11px] text-muted-foreground">Inactive</p>
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {!brand.isActive && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onActivate(brand)}
            className="h-8 px-2.5 rounded-md text-xs font-medium border border-border hover:bg-muted disabled:opacity-50"
          >
            Set active
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => onDelete(brand)}
          className="h-8 w-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 disabled:opacity-50"
          aria-label={`Delete ${brand.name}`}
        >
          <Icon name="Trash2" size={15} />
        </button>
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-lg border border-border bg-muted/40 p-3 min-h-[88px] flex items-center justify-center">
        {brand.logo ? (
          <img src={brand.logo} alt="" className="max-h-16 max-w-full object-contain" />
        ) : (
          <span className="text-[11px] text-muted-foreground">No logo</span>
        )}
      </div>
      <div className="rounded-lg border border-border bg-muted/40 p-3 min-h-[88px] flex items-center justify-center">
        {brand.signature ? (
          <img src={brand.signature} alt="" className="max-h-16 max-w-full object-contain" />
        ) : (
          <span className="text-[11px] text-muted-foreground">No signature</span>
        )}
      </div>
    </div>
  </div>
);

/**
 * Manage multiple company logo + signature packs. The active pack is written
 * onto Company.logo / payslipSignature so every document template picks it up.
 */
const DocumentBrandingPanel = ({ onActiveChange }) => {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [uploading, setUploading] = useState({ logo: false, signature: false });
  const onActiveChangeRef = useRef(onActiveChange);
  onActiveChangeRef.current = onActiveChange;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await documentsService.brands();
      setBrands(rows);
      const active = rows.find((b) => b.isActive);
      if (active) onActiveChangeRef.current?.(active);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not load branding'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const upload = async (file, field) => {
    if (!file) return;
    setUploading((u) => ({ ...u, [field]: true }));
    try {
      const res = await uploadService.uploadImage(file);
      const url = res?.url || res?.data?.url;
      if (!url) throw new Error('Upload failed');
      setForm((f) => ({ ...f, [field]: url }));
      toast.success(field === 'logo' ? 'Logo uploaded' : 'Signature uploaded');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Upload failed'));
    } finally {
      setUploading((u) => ({ ...u, [field]: false }));
    }
  };

  const save = async () => {
    if (!form.name.trim()) {
      toast.error('Give this branding pack a name');
      return;
    }
    if (!form.logo && !form.signature) {
      toast.error('Upload a logo or a signature');
      return;
    }
    setBusy(true);
    try {
      const created = await documentsService.createBrand({
        name: form.name.trim(),
        logo: form.logo || null,
        signature: form.signature || null,
        isActive: brands.length === 0 || !brands.some((b) => b.isActive),
      });
      setForm(emptyForm());
      toast.success(created.isActive ? 'Saved and set as active' : 'Branding pack saved');
      await load();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save'));
    } finally {
      setBusy(false);
    }
  };

  const activate = async (brand) => {
    setBusy(true);
    try {
      await documentsService.activateBrand(brand.id);
      toast.success(`“${brand.name}” is now on all documents`);
      await load();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not activate'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (brand) => {
    if (!window.confirm(`Delete branding pack “${brand.name}”?`)) return;
    setBusy(true);
    try {
      await documentsService.removeBrand(brand.id);
      toast.success('Deleted');
      await load();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not delete'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold text-foreground">Document branding</h2>
        <p className="mt-1 text-sm text-muted-foreground max-w-2xl">
          Upload company logos and authorised signatures. You can keep several packs — the active one
          appears on every letter, policy, certificate and proposal.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block space-y-1.5 sm:col-span-2 lg:col-span-1">
            <span className="text-xs font-medium text-foreground">Pack name</span>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Official letterhead"
              className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">Company logo</span>
            <div className="rounded-md border border-dashed border-border bg-muted/30 p-3 min-h-[104px] flex flex-col items-center justify-center gap-2">
              {form.logo ? (
                <img src={form.logo} alt="" className="max-h-14 max-w-full object-contain" />
              ) : (
                <Icon name="Image" size={20} className="text-muted-foreground" />
              )}
              <input
                type="file"
                accept="image/*"
                disabled={uploading.logo || busy}
                onChange={(e) => {
                  upload(e.target.files?.[0], 'logo');
                  e.target.value = '';
                }}
                className="block w-full text-[11px] text-muted-foreground file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:bg-primary/10 file:text-primary file:text-xs file:font-medium"
              />
              {form.logo && (
                <button type="button" className="text-[11px] text-muted-foreground hover:text-foreground" onClick={() => setForm((f) => ({ ...f, logo: '' }))}>
                  Clear
                </button>
              )}
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">Authorised signature</span>
            <div className="rounded-md border border-dashed border-border bg-muted/30 p-3 min-h-[104px] flex flex-col items-center justify-center gap-2">
              {form.signature ? (
                <img src={form.signature} alt="" className="max-h-14 max-w-full object-contain" />
              ) : (
                <Icon name="PenLine" size={20} className="text-muted-foreground" />
              )}
              <input
                type="file"
                accept="image/*"
                disabled={uploading.signature || busy}
                onChange={(e) => {
                  upload(e.target.files?.[0], 'signature');
                  e.target.value = '';
                }}
                className="block w-full text-[11px] text-muted-foreground file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:bg-primary/10 file:text-primary file:text-xs file:font-medium"
              />
              {form.signature && (
                <button type="button" className="text-[11px] text-muted-foreground hover:text-foreground" onClick={() => setForm((f) => ({ ...f, signature: '' }))}>
                  Clear
                </button>
              )}
            </div>
          </label>
        </div>

        <div className="mt-4 flex justify-end">
          <Btn variant="primary" icon="Save" disabled={busy || uploading.logo || uploading.signature} onClick={save}>
            Save branding pack
          </Btn>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3">Saved packs</h3>
        {loading ? (
          <div className="py-16 flex justify-center text-muted-foreground">
            <Icon name="Loader2" size={24} className="animate-spin" />
          </div>
        ) : brands.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card py-12 px-6 text-center">
            <Icon name="Stamp" size={22} className="mx-auto text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">No branding packs yet. Upload a logo and signature above.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {brands.map((b) => (
              <BrandCard key={b.id} brand={b} busy={busy} onActivate={activate} onDelete={remove} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DocumentBrandingPanel;
