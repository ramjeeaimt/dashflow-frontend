import React, { useEffect, useState } from 'react';
import api from '../../../api/client';
import { API_ENDPOINTS } from '../../../api/endpoints';
import { toast } from 'react-hot-toast';
import Icon from '../../../components/AppIcon';
import WorkFromHomeRequestList from './WorkFromHomeRequestList';

const WorkFromHomeRequestManager = () => {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [actionLoadingId, setActionLoadingId] = useState(null);
    const [activeTab, setActiveTab] = useState('pending');

    const fetchPendingRequests = async () => {
        setLoading(true);
        try {
            const res = await api.get(API_ENDPOINTS.WFH_REQUESTS.BASE, { params: { status: 'PENDING' } });
            setRequests(res.data?.data || res.data || []);
        } catch (error) {
            console.error('Failed to fetch Work From Home requests:', error);
            toast.error('Failed to load pending requests');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (activeTab === 'pending') {
            fetchPendingRequests();
        }
    }, [activeTab]);

    const handleAction = async (id, status) => {
        const adminComment = window.prompt(`Enter comment for ${status.toLowerCase()} (optional):`);
        if (adminComment === null) return;

        setActionLoadingId(id);
        try {
            await api.patch(API_ENDPOINTS.WFH_REQUESTS.UPDATE_STATUS(id), { status, adminComment });
            toast.success(`Request ${status.toLowerCase()}`);
            fetchPendingRequests();
        } catch (error) {
            console.error('Failed to update request:', error);
            toast.error(error.response?.data?.message || 'Operation failed');
        } finally {
            setActionLoadingId(null);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this request permanently?')) return;
        try {
            await api.delete(API_ENDPOINTS.WFH_REQUESTS.BY_ID(id));
            toast.success('Request deleted');
            fetchPendingRequests();
        } catch (error) {
            console.error('Failed to delete request:', error);
            toast.error('Delete failed');
        }
    };

    return (
        <div className="space-y-2.5">
            <div className="flex items-center justify-between">
                <div className="flex bg-muted/60 p-0.5 rounded-md w-fit border border-border">
                    <button 
                        onClick={() => setActiveTab('pending')}
                        className={`px-3 py-1 rounded text-[11px] font-medium transition-colors ${
 activeTab === 'pending' 
 ? 'bg-card text-primary shadow-sm' 
 : 'text-muted-foreground hover:text-foreground'
 }`}
                    >
                        Pending
                    </button>
                    <button 
                        onClick={() => setActiveTab('history')}
                        className={`px-3 py-1 rounded text-[11px] font-medium transition-colors ${
 activeTab === 'history' 
 ? 'bg-card text-primary shadow-sm' 
 : 'text-muted-foreground hover:text-foreground'
 }`}
                    >
                        History
                    </button>
                </div>
            </div>

            {activeTab === 'pending' ? (
                loading ? (
                    <div className="py-6 text-center text-muted-foreground text-xs">
                        Loading requests…
                    </div>
                ) : requests.length === 0 ? (
                    <div className="py-6 text-center bg-muted/40 border border-dashed border-border rounded-lg">
                        <p className="text-xs font-medium text-muted-foreground">No pending work-from-home requests</p>
                    </div>
                ) : (
                    <div className="bg-card border border-border rounded-lg overflow-hidden">
                        <div className="px-3 py-2 border-b border-border bg-muted/40 flex justify-between items-center">
                            <h3 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                                <Icon name="Home" size={13} className="text-primary" /> Work from home
                            </h3>
                            <span className="bg-primary text-white text-[9px] font-semibold px-1.5 py-0.5 rounded">
                                {requests.length}
                            </span>
                        </div>
                        
                        <div className="divide-y divide-border/60">
                            {requests.map(req => (
                                <div key={req.id} className="px-3 py-2.5 hover:bg-muted/30 transition-colors flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="w-8 h-8 rounded-full bg-primary/10 border border-border flex items-center justify-center text-primary text-xs font-semibold shrink-0">
                                            {req.employee?.user?.firstName?.[0] || 'E'}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-semibold text-foreground leading-tight truncate">
                                                {req.employee?.user?.firstName} {req.employee?.user?.lastName}
                                            </p>
                                            <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1">
                                                <Icon name="Calendar" size={10} /> {req.startDate} → {req.endDate}
                                            </p>
                                            {req.reason && (
                                              <p className="text-[11px] text-muted-foreground mt-1 truncate">
                                                {req.reason}
                                              </p>
                                            )}
                                        </div>
                                    </div>
                                    
                                    <div className="flex items-center space-x-2">
                                        <button 
                                            onClick={() => handleDelete(req.id)}
                                            className="p-1.5 text-muted-foreground hover:text-rose-500 hover:bg-rose-50 rounded-md transition-colors"
                                            title="Delete permanently"
                                        >
                                            <Icon name="Trash2" size={14} />
                                        </button>
                                        <button 
                                            onClick={() => handleAction(req.id, 'REJECTED')}
                                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-md transition-colors"
                                            title="Reject"
                                        >
                                            <Icon name="X" size={14} />
                                        </button>
                                        <button 
                                            onClick={() => handleAction(req.id, 'APPROVED')}
                                            className={`h-7 px-2.5 bg-primary text-white text-[11px] font-medium rounded-md hover:bg-primary/90 transition-colors inline-flex items-center gap-1 ${actionLoadingId === req.id ? 'opacity-60 cursor-not-allowed' : ''}`}
                                            disabled={actionLoadingId === req.id}
                                        >
                                            {actionLoadingId === req.id ? (
                                                <Icon name="Loader2" size={14} className="animate-spin mr-1" />
                                            ) : (
                                                <Icon name="Check" size={14} />
                                            )}
                                            Approve
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )
            ) : (
                <WorkFromHomeRequestList />
            )}
        </div>
    );
};

export default WorkFromHomeRequestManager;
