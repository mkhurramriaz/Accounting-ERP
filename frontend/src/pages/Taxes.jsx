import CrudModule from '@/modules/CrudModule/CrudModule';
import TaxForm from '@/forms/TaxForm';
import useLanguage from '@/locale/useLanguage';

export default function Taxes() {
  const translate = useLanguage();
  const config = {
    entity: 'taxes',
    PANEL_TITLE: translate('taxes'),
    DATATABLE_TITLE: translate('taxes_list'),
    ADD_NEW_ENTITY: translate('add_new_tax'),
    ENTITY_NAME: translate('tax'),
    fields: {
      taxName: { type: 'string' },
      taxValue: { type: 'number' },
      enabled: { type: 'boolean' },
      isDefault: { type: 'boolean' },
    },
    searchConfig: { displayLabels: ['taxName'], searchFields: 'taxName' },
    deleteModalLabels: ['taxName'],
  };
  return <CrudModule config={config} createForm={<TaxForm />} updateForm={<TaxForm isUpdateForm />} />;
}
