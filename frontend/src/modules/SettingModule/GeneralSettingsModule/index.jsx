import SetingsSection from '../components/SetingsSection';
import UpdateSettingModule from '../components/UpdateSettingModule';
import GeneralSettingForm from './forms/GeneralSettingForm';
import AIKnowledgeBase from './components/AIKnowledgeBase';
import useLanguage from '@/locale/useLanguage';

export default function GeneralSettingsModule({ config }) {
  const translate = useLanguage();
  return (
    <UpdateSettingModule config={config}>
      <SetingsSection
        title={translate('App Settings')}
        description={translate('Update your app configuration')}
      >
        <GeneralSettingForm />
      </SetingsSection>
      <SetingsSection
        title="AI Knowledge Base"
        description="Upload company PDFs for document-grounded answers in the ERP assistant. Documents become searchable after indexing completes."
      >
        <AIKnowledgeBase />
      </SetingsSection>
    </UpdateSettingModule>
  );
}
