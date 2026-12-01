import React, { useState, useEffect } from 'react';
import useAuthStore from '../../../store/useAuthStore';
import api from '../../../api/client';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Icon from '../../../components/AppIcon';
import { FormSkeleton } from '../../../components/ui/Skeleton';

const CompanyDetails = () => {
    const { user } = useAuthStore();
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        website: '',
        industry: '',
        size: '',
        email: '',
        phone: '',
        address: '',
        city: '',
        country: '',
        openingTime: '',
        closingTime: ''
    });

    const fetchCompany = async () => {
        const activeCompanyId = user?.company?.id || user?.companyId;
        if (!activeCompanyId) return;
        try {
            setLoading(true);

            // Fetch by ID
            const response = await api.get(`/system-company/id/${activeCompanyId}`);
            const data = response.data;
            const company = data?.data || data;

            if (!company || (data && data.data === null)) {
                console.warn('Company data not found or is null');
                return;
            }

            setFormData({
                name: company.name || '',
                website: company.website || '',
                industry: company.industry || '',
                size: company.size || '',
                email: company.email || '',
                phone: company.phone || '',
                address: company.address || '',
                city: company.city || '',
                country: company.country || '',
                openingTime: company.openingTime || '',
                closingTime: company.closingTime || ''
            });
        } catch (error) {
            console.error('Failed to fetch company details:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCompany();
    }, [user]);

    const handleChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const activeCompanyId = user?.company?.id || user?.companyId;
        if (!activeCompanyId) {
            alert('User or company information is missing. Please try logging in again.');
            return;
        }
        try {
            setSaving(true);
            await api.patch(`/system-company/${activeCompanyId}`, formData);
            alert('Company details updated successfully');
            setIsEditing(false);
            fetchCompany(); // Refresh data
        } catch (error) {
            console.error('Failed to update company:', error);
            alert('Failed to update company details');
        } finally {
            setSaving(false);
        }
    };

    if (loading && !formData.name) return <FormSkeleton />;

    return (
        <div>
            {!isEditing && (
                <div className="flex justify-end items-center mb-2">
                    <Button
                        onClick={() => setIsEditing(true)}
                        variant="outline"
                        size="xs"
                        className="border-border text-foreground hover:bg-muted/60"
                    >
                        <Icon name="Edit" size={12} className="mr-1.5" />
                        Edit Details
                    </Button>
                </div>
            )}

            {isEditing ? (
                <form onSubmit={handleSubmit} className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-3 gap-y-2.5 bg-muted/40 p-3 rounded-lg border border-border">
                        <Input size="sm" label="Company Name" value={formData.name} onChange={(e) => handleChange('name', e.target.value)} required placeholder="Acme Inc." />
                        <Input size="sm" label="Official Website" value={formData.website} onChange={(e) => handleChange('website', e.target.value)} placeholder="https://example.com" />
                        <Input size="sm" label="Industry Type" value={formData.industry} onChange={(e) => handleChange('industry', e.target.value)} placeholder="Technology, Manufacturing, etc." />
                        <Input size="sm" label="Estimated Size" value={formData.size} onChange={(e) => handleChange('size', e.target.value)} placeholder="e.g. 50-100" />
                        <Input size="sm" label="Primary Email" value={formData.email} onChange={(e) => handleChange('email', e.target.value)} disabled className="bg-muted" />
                        <Input size="sm" label="Support Phone" value={formData.phone} onChange={(e) => handleChange('phone', e.target.value)} placeholder="+1 (555) 000-0000" />
                        <div className="md:col-span-2">
                            <Input size="sm" label="HQ Address" value={formData.address} onChange={(e) => handleChange('address', e.target.value)} placeholder="Street address, Floor, Suite" />
                        </div>
                        <Input size="sm" label="City" value={formData.city} onChange={(e) => handleChange('city', e.target.value)} />
                        <Input size="sm" label="Country" value={formData.country} onChange={(e) => handleChange('country', e.target.value)} />
                        <div className="md:col-span-2 grid grid-cols-2 gap-3 border-t border-border pt-2.5">
                            <Input size="sm" label="Business Opening Time" type="time" value={formData.openingTime} onChange={(e) => handleChange('openingTime', e.target.value)} />
                            <Input size="sm" label="Business Closing Time" type="time" value={formData.closingTime} onChange={(e) => handleChange('closingTime', e.target.value)} />
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                        <Button variant="ghost" size="xs" onClick={() => setIsEditing(false)} type="button" className="text-muted-foreground hover:text-foreground">
                            Cancel
                        </Button>
                        <Button type="submit" size="xs" loading={saving} className="bg-primary hover:bg-primary/90 text-white shadow-sm">
                            <Icon name="Save" size={12} className="mr-1.5" />
                            Save Changes
                        </Button>
                    </div>
                </form>
            ) : (
                <div className="divide-y divide-border">
                    <DetailRow label="Legal Name" value={formData.name} icon="Building" />
                    <DetailRow
                        label="Website"
                        value={formData.website}
                        icon="Globe"
                        isLink
                    />
                    <DetailRow label="Industry" value={formData.industry} icon="Briefcase" />
                    <DetailRow label="Organization Size" value={formData.size} icon="Users" />
                    <DetailRow label="Corporate Email" value={formData.email} icon="Mail" />
                    <DetailRow label="Phone Number" value={formData.phone} icon="Phone" />
                    <DetailRow
                        label="Headquarters"
                        value={[formData.address, formData.city, formData.country].filter(Boolean).join(', ') || 'Not provided'}
                        icon="MapPin"
                    />
                    <DetailRow
                        label="Operating Hours"
                        value={formData.openingTime && formData.closingTime ? `${formData.openingTime} - ${formData.closingTime}` : null}
                        icon="Clock"
                    />
                </div>
            )}
        </div>
    );
};

const DetailRow = ({ label, value, icon, isLink }) => (
    <div className="py-2 flex flex-col sm:flex-row sm:items-center group">
        <div className="w-full sm:w-1/3 flex items-center gap-2 mb-0.5 sm:mb-0">
            <div className="w-6 h-6 rounded-md bg-muted/60 flex items-center justify-center text-muted-foreground/70 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                <Icon name={icon} size={12} />
            </div>
            <span className="text-xs font-medium text-muted-foreground">{label}</span>
        </div>
        <div className="w-full sm:w-2/3 pl-8 sm:pl-0">
            {isLink && value ? (
                <a
                    href={value.startsWith('http') ? value : `https://${value}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
                >
                    {value}
                    <Icon name="ExternalLink" size={11} />
                </a>
            ) : (
                <p className="text-xs font-semibold text-foreground">{value || 'Not provided'}</p>
            )}
        </div>
    </div>
);

export default CompanyDetails;
