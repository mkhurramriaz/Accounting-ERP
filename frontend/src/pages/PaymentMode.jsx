import CrudModule from '@/modules/CrudModule/CrudModule';
import PaymentModeForm from '@/forms/PaymentModeForm';
import useLanguage from '@/locale/useLanguage';

export default function PaymentMode() {
  const translate = useLanguage();
  const config = {
    entity: 'paymentMode',
    PANEL_TITLE: translate('payments_mode'),
    DATATABLE_TITLE: translate('payments_mode'),
    ADD_NEW_ENTITY: translate('add_new_payment_mode'),
    ENTITY_NAME: translate('Payment Mode'),
    fields: {
      name: { type: 'string' },
      description: { type: 'string' },
      enabled: { type: 'boolean' },
      isDefault: { type: 'boolean' },
    },
    searchConfig: { displayLabels: ['name'], searchFields: 'name' },
    deleteModalLabels: ['name'],
  };
  return <CrudModule config={config} createForm={<PaymentModeForm />} updateForm={<PaymentModeForm isUpdateForm />} />;
}
