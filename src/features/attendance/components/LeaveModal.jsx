import React, { useEffect, useState } from 'react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import api from '../../../api/client';
import { API_ENDPOINTS } from '../../../api/endpoints';
import hr from '../../../services/hr.service';
import useModalBehavior from '../../../hooks/useModalBehavior';

const LeaveModal = ({ isOpen, onClose, employeeId, onSave }) => {
  useModalBehavior(isOpen, onClose);
    const [formData, setFormData] = useState({
        startDate: '',
        endDate: '',
        reason: '',
        leaveTypeId: ''
    });
    const [types, setTypes] = useState([]);
    const [loading, setLoading] = useState(false);

    // The company's own leave types (the server refuses any other type)
    useEffect(() => {
        if (!isOpen) return;
        hr.leave.types()
            .then((list) => {
                setTypes(list);
                setFormData((prev) => (prev.leaveTypeId || !list.length ? prev : { ...prev, leaveTypeId: list[0].id }));
            })
            .catch(() => setTypes([]));
    }, [isOpen]);

    if (!isOpen) return null;

    const handleChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {

            const chosen = types.find((t) => t.id === formData.leaveTypeId);
            await api.post(API_ENDPOINTS.LEAVES.BASE, {
                employeeId,
                ...formData,
                type: chosen?.name || '',
            });
            alert('Leave request submitted successfully');
            onSave();
            onClose();
        } catch (error) {
            console.error('Failed to submit leave request:', error);
            const msg = error?.response?.data?.message;
            alert(Array.isArray(msg) ? msg.join(', ') : msg || 'Failed to submit leave request');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-card w-full max-w-md p-6 rounded-lg shadow-sm border border-border">
                <h2 className="text-xl font-semibold mb-4">Request Leave</h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <Select
                        label="Leave Type"
                        options={types.map((t) => ({ value: t.id, label: t.name }))}
                        value={formData.leaveTypeId}
                        onChange={(val) => handleChange('leaveTypeId', val)}
                    />
                    <Input
                        label="Start Date"
                        type="date"
                        value={formData.startDate}
                        onChange={(e) => handleChange('startDate', e.target.value)}
                        required
                    />
                    <Input
                        label="End Date"
                        type="date"
                        value={formData.endDate}
                        onChange={(e) => handleChange('endDate', e.target.value)}
                        required
                    />
                    <Input
                        label="Reason"
                        value={formData.reason}
                        onChange={(e) => handleChange('reason', e.target.value)}
                        required
                    />
                    <div className="flex justify-end space-x-3 mt-6">
                        <Button variant="ghost" onClick={onClose} type="button">
                            Cancel
                        </Button>
                        <Button type="submit" loading={loading}>
                            Submit Request
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default LeaveModal;
