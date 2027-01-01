import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  Activity,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Plug,
  Plus,
  RefreshCw,
  Settings2,
  Shield,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';
import apiClient from '../../../api/client';

const EXPIRY_OPTIONS = [
  { label: '30 days', value: 30 },
  { label: '90 days', value: 90 },
  { label: '1 year', value: 365 },
  { label: 'Never expires', value: 0 },
];

const formatDate = (value) => {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
};

const formatDateTime = (value) => {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
};

const APPROVAL_BADGE = {
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  approved: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  rejected: 'bg-destructive/10 text-destructive',
};

export default function ConnectorsPage() {
  const [scopes, setScopes] = useState([]);
  const [tokens, setTokens] = useState([]);
  const [logs, setLogs] = useState([]);
  const [policy, setPolicy] = useState({
    allowEmployeeTokens: true,
    requireAdminApproval: true,
    defaultDailyLimit: 500,
    canManage: false,
  });
  // The API decides who governs tokens, so the page never offers a button it refuses.
  const isAdmin = Boolean(policy.canManage);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const [name, setName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState(['tasks:read', 'projects:read']);
  const [expiresInDays, setExpiresInDays] = useState(90);
  const [dailyLimitInput, setDailyLimitInput] = useState(500);

  const [revealedToken, setRevealedToken] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingScopes, setEditingScopes] = useState([]);

  const unwrap = (res) => res?.data?.data ?? res?.data;

  const mcpEndpoint = useMemo(() => {
    const base = (apiClient?.defaults?.baseURL || 'https://api.dashflow.difmo.com/api').replace(/\/+$/, '');
    return `${base}/mcp`;
  }, []);

  const mcpConfigJson = useMemo(() => {
    const tokenValue = revealedToken?.token || 'df_live_YOUR_TOKEN_HERE';
    return JSON.stringify(
      {
        mcpServers: {
          dashflow: {
            type: 'http',
            url: mcpEndpoint,
            headers: {
              Authorization: `Bearer ${tokenValue}`,
            },
          },
        },
      },
      null,
      2,
    );
  }, [mcpEndpoint, revealedToken]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [scopesRes, tokensRes, policyRes, logsRes] = await Promise.all([
        apiClient.get('/connectors/scopes'),
        apiClient.get('/connectors/tokens'),
        apiClient.get('/connectors/policy'),
        apiClient.get('/connectors/logs'),
      ]);
      const scopeList = unwrap(scopesRes);
      const tokenList = unwrap(tokensRes);
      const policyData = unwrap(policyRes);
      const logList = unwrap(logsRes);
      setScopes(Array.isArray(scopeList) ? scopeList : []);
      setTokens(Array.isArray(tokenList) ? tokenList : []);
      setLogs(Array.isArray(logList) ? logList : []);
      if (policyData && typeof policyData === 'object') {
        setPolicy(policyData);
        setDailyLimitInput(policyData.defaultDailyLimit ?? 500);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load connectors & tokens');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const copyText = async (key, text, label = 'Copied') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(label);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 2000);
    } catch {
      toast.error('Clipboard permission denied');
    }
  };

  const toggleScope = (scopeKey, list, setter) => {
    setter(
      list.includes(scopeKey)
        ? list.filter((s) => s !== scopeKey)
        : [...list, scopeKey],
    );
  };

  const handlePolicySave = async (nextPolicy) => {
    setSavingPolicy(true);
    try {
      const res = await apiClient.patch('/connectors/policy', nextPolicy);
      const saved = unwrap(res);
      if (saved) setPolicy(saved);
      toast.success('Admin connector policy updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update policy');
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Please enter a connector or token name');
      return;
    }
    if (selectedScopes.length === 0) {
      toast.error('Select at least one permission scope');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.post('/connectors/tokens', {
        name: name.trim(),
        permissions: selectedScopes,
        expiresInDays: expiresInDays || undefined,
        ...(isAdmin ? { dailyLimit: Number(dailyLimitInput) || 0 } : {}),
      });
      const created = unwrap(res);
      setRevealedToken(created);
      setName('');
      toast.success(
        created?.approvalStatus === 'pending'
          ? 'Token created — waiting for Company Admin approval'
          : 'Connector token created',
      );
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create token');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (token) => {
    try {
      await apiClient.patch(`/connectors/tokens/${token.id}`, {
        isActive: !token.isActive,
      });
      toast.success(token.isActive ? 'Token paused' : 'Token activated');
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update token');
    }
  };

  const handleApproval = async (token, approvalStatus) => {
    try {
      await apiClient.patch(`/connectors/tokens/${token.id}`, { approvalStatus });
      toast.success(approvalStatus === 'approved' ? 'Token approved' : 'Token rejected');
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update approval status');
    }
  };

  const handleSavePermissions = async (id) => {
    if (editingScopes.length === 0) {
      toast.error('Select at least one permission');
      return;
    }
    try {
      const res = await apiClient.patch(`/connectors/tokens/${id}`, {
        permissions: editingScopes,
      });
      setEditingId(null);
      toast.success(
        unwrap(res)?.approvalStatus === 'pending'
          ? 'Saved — an admin must approve the added permissions before the token works again'
          : 'Permissions updated',
      );
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update permissions');
    }
  };

  const handleDelete = async (token) => {
    if (!window.confirm(`Revoke and delete "${token.name}"? Any connected LLM or script using it will stop working immediately.`)) {
      return;
    }
    try {
      await apiClient.delete(`/connectors/tokens/${token.id}`);
      if (revealedToken?.id === token.id) setRevealedToken(null);
      toast.success('Token revoked');
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to revoke token');
    }
  };

  const employeeBlocked = !isAdmin && !policy.allowEmployeeTokens;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <Plug className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Connectors &amp; MCP Tokens</h1>
            <p className="text-sm text-muted-foreground">
              Generate permission-scoped tokens for LLMs &amp; external tools, with admin approval, daily request limits, and full activity tracking.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border border-border bg-card hover:bg-muted text-foreground self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Company Admin Governance Controls */}
      {isAdmin && (
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-primary" />
            <h2 className="text-base font-semibold text-foreground">Company Admin Governance &amp; Limits</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border bg-background cursor-pointer">
              <div>
                <div className="text-xs font-medium text-foreground">Allow Employee Tokens</div>
                <div className="text-[11px] text-muted-foreground">Let any team member create connector tokens</div>
              </div>
              <input
                type="checkbox"
                checked={policy.allowEmployeeTokens}
                disabled={savingPolicy}
                onChange={(e) => handlePolicySave({ ...policy, allowEmployeeTokens: e.target.checked })}
                className="rounded border-border text-primary focus:ring-primary"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border bg-background cursor-pointer">
              <div>
                <div className="text-xs font-medium text-foreground">Require Admin Approval</div>
                <div className="text-[11px] text-muted-foreground">Employee tokens stay pending until approved</div>
              </div>
              <input
                type="checkbox"
                checked={policy.requireAdminApproval}
                disabled={savingPolicy}
                onChange={(e) => handlePolicySave({ ...policy, requireAdminApproval: e.target.checked })}
                className="rounded border-border text-primary focus:ring-primary"
              />
            </label>

            <div className="flex items-center gap-2 p-3 rounded-lg border border-border bg-background">
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium text-foreground">Default Daily Limit</div>
                <div className="text-[11px] text-muted-foreground">Requests / day (0 = unlimited)</div>
              </div>
              <input
                type="number"
                min={0}
                value={policy.defaultDailyLimit}
                onChange={(e) => setPolicy((p) => ({ ...p, defaultDailyLimit: Number(e.target.value) || 0 }))}
                className="w-20 px-2 py-1 rounded border border-border bg-card text-xs text-foreground"
              />
              <button
                type="button"
                disabled={savingPolicy}
                onClick={() => handlePolicySave(policy)}
                className="px-2.5 py-1 rounded bg-primary text-primary-foreground text-xs font-medium hover:opacity-90"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {revealedToken?.token && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <KeyRound className="w-4 h-4" />
                Copy your new token now — it will only be shown once
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Token for <span className="font-medium text-foreground">{revealedToken.name}</span>
                {revealedToken.approvalStatus === 'pending' && ' (Pending Company Admin approval before use)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRevealedToken(null)}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Dismiss
            </button>
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 px-3 py-2 rounded-lg bg-background border border-border text-xs font-mono break-all select-all">
              {revealedToken.token}
            </code>
            <button
              type="button"
              onClick={() => copyText('revealed-token', revealedToken.token, 'Token copied')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 shrink-0"
            >
              {copiedKey === 'revealed-token' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              Copy Token
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Create Token Form */}
        <form
          onSubmit={handleCreate}
          className="lg:col-span-3 rounded-xl border border-border bg-card p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-primary" />
              <h2 className="text-base font-semibold text-foreground">
                {isAdmin ? 'Generate Connector Token' : 'Request Connector Token'}
              </h2>
            </div>
            {!isAdmin && policy.requireAdminApproval && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                Requires Admin Approval
              </span>
            )}
          </div>

          {employeeBlocked ? (
            <div className="p-4 rounded-lg border border-border bg-muted/40 text-xs text-muted-foreground">
              Your company administrator has currently disabled self-service token generation for employees. Contact your Company Admin to enable it.
            </div>
          ) : (
            <>
              <div className={`grid grid-cols-1 gap-3 ${isAdmin ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    Connector / Client Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Claude Desktop, Cursor IDE, Zapier Sync"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    Expiration
                  </label>
                  <select
                    value={expiresInDays}
                    onChange={(e) => setExpiresInDays(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    {EXPIRY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                {isAdmin && (
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">
                      Daily Limit (0 = unlimited)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={dailyLimitInput}
                      onChange={(e) => setDailyLimitInput(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5" />
                    Allowed Permissions ({selectedScopes.length} selected)
                  </label>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedScopes(scopes.map((s) => s.key))}
                      className="text-primary hover:underline"
                    >
                      Select all
                    </button>
                    <span className="text-border">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedScopes([])}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {scopes.map((scope) => {
                    const checked = selectedScopes.includes(scope.key);
                    return (
                      <label
                        key={scope.key}
                        className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                          checked
                            ? 'border-primary/50 bg-primary/5'
                            : 'border-border bg-background hover:bg-muted/40'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleScope(scope.key, selectedScopes, setSelectedScopes)}
                          className="mt-0.5 rounded border-border text-primary focus:ring-primary"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-foreground flex items-center gap-1.5 flex-wrap">
                            <span>{scope.label}</span>
                            <code className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                              {scope.key}
                            </code>
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                            {scope.description}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4" />
                  {submitting ? 'Generating...' : isAdmin ? 'Generate Token' : 'Request Token'}
                </button>
              </div>
            </>
          )}
        </form>

        {/* MCP Setup Panel */}
        <div className="lg:col-span-2 rounded-xl border border-border bg-card p-5 space-y-3 flex flex-col">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Terminal className="w-4 h-4 text-primary" />
              MCP Client Config
            </h2>
            <button
              type="button"
              onClick={() => copyText('mcp-json', mcpConfigJson, 'MCP config copied')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-background hover:bg-muted text-xs font-medium"
            >
              {copiedKey === 'mcp-json' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              Copy JSON
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            Paste into Claude Desktop, Cursor, or Antigravity MCP settings. Every tool call is rate-limited and logged under the token owner.
          </p>
          <div className="text-xs space-y-1">
            <div className="text-muted-foreground">Endpoint URL:</div>
            <div className="flex items-center gap-1.5">
              <code className="flex-1 px-2.5 py-1.5 rounded bg-muted text-[11px] font-mono break-all">
                {mcpEndpoint}
              </code>
              <button
                type="button"
                onClick={() => copyText('mcp-url', mcpEndpoint, 'Endpoint URL copied')}
                className="p-1.5 rounded border border-border hover:bg-muted"
                title="Copy endpoint URL"
              >
                {copiedKey === 'mcp-url' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
          <pre className="flex-1 p-3 rounded-lg bg-muted/70 border border-border text-[11px] font-mono overflow-x-auto leading-relaxed">
            {mcpConfigJson}
          </pre>
        </div>
      </div>

      {/* Existing Tokens List */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            {isAdmin ? 'All Company Connector Tokens' : 'My Connector Tokens'} ({tokens.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Loading tokens...</div>
        ) : tokens.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No connector tokens yet.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {tokens.map((token) => {
              const isEditing = editingId === token.id;
              const approval = token.approvalStatus || 'approved';
              return (
                <div key={token.id} className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm text-foreground">{token.name}</span>
                        <code className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground font-mono">
                          {token.prefix}...
                        </code>
                        <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium capitalize ${APPROVAL_BADGE[approval] || APPROVAL_BADGE.approved}`}>
                          {approval === 'pending' ? 'Pending Approval' : approval}
                        </span>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                            token.isActive
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {token.isActive ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
                        {token.createdByName && <span>Owner: <strong className="text-foreground font-medium">{token.createdByName}</strong></span>}
                        <span>
                          Usage: <strong className="text-foreground font-medium">{token.todayUsageCount || 0}</strong> / {token.dailyLimit > 0 ? token.dailyLimit : '∞'} today ({token.totalUsageCount || 0} total)
                        </span>
                        <span>Expires: {token.expiresAt ? formatDate(token.expiresAt) : 'Never'}</span>
                        <span>Last used: {token.lastUsedAt ? formatDateTime(token.lastUsedAt) : 'Never'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {isAdmin && approval === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleApproval(token, 'approved')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApproval(token, 'rejected')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-destructive/40 text-destructive text-xs font-medium hover:bg-destructive/10"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingId(null);
                          } else {
                            setEditingId(token.id);
                            setEditingScopes(Array.isArray(token.permissions) ? token.permissions : []);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted"
                      >
                        {isEditing ? 'Cancel' : 'Edit Scopes'}
                      </button>
                      {approval === 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleToggleActive(token)}
                          className="px-2.5 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted"
                        >
                          {token.isActive ? 'Pause' : 'Activate'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(token)}
                        className="p-1.5 rounded-lg border border-border text-destructive hover:bg-destructive/10"
                        title="Revoke token"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="p-3 rounded-lg bg-muted/40 border border-border space-y-3">
                      <div className="flex flex-wrap gap-2">
                        {scopes.map((scope) => {
                          const active = editingScopes.includes(scope.key);
                          return (
                            <button
                              key={scope.key}
                              type="button"
                              onClick={() => toggleScope(scope.key, editingScopes, setEditingScopes)}
                              className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${
                                active
                                  ? 'bg-primary text-primary-foreground border-primary'
                                  : 'bg-background text-muted-foreground border-border hover:text-foreground'
                              }`}
                            >
                              {scope.key}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleSavePermissions(token.id)}
                          className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90"
                        >
                          Save Permissions
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {(token.permissions || []).map((perm) => (
                        <span
                          key={perm}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-primary/10 text-primary font-mono"
                        >
                          {perm}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Token Activity & Audit Log */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center gap-2">
          <Activity className="w-4 h-4 text-primary" />
          <h2 className="text-base font-semibold text-foreground">
            Token Activity &amp; Audit Log ({logs.length})
          </h2>
        </div>

        {logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No token activity recorded yet. Every change or query performed via a token appears here.
          </div>
        ) : (
          <div className="divide-y divide-border max-h-96 overflow-y-auto">
            {logs.map((log) => (
              <div key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-foreground font-medium truncate">{log.summary}</div>
                  <div className="text-muted-foreground flex flex-wrap gap-x-3">
                    <span>Token: <code className="font-mono">{log.tokenName}</code></span>
                    <span>Action: <code className="font-mono">{log.toolName}</code></span>
                    {log.actorName && <span>By: {log.actorName}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                      log.status === 'success'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : log.status === 'rate_limited'
                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        : 'bg-destructive/10 text-destructive'
                    }`}
                  >
                    {log.status}
                  </span>
                  <span className="text-muted-foreground">{formatDateTime(log.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
