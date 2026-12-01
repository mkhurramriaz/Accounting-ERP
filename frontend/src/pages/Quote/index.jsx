import dayjs from 'dayjs';
import useLanguage from '@/locale/useLanguage';
import { useMoney, useDate } from '@/settings';
import QuoteDataTableModule from '@/modules/QuoteModule/QuoteDataTableModule';

export default function Quote() {
  const translate = useLanguage();
  const { dateFormat } = useDate();
  const { moneyFormatter } = useMoney();
  const config = {
    entity: 'quote',
    PANEL_TITLE: translate('quote'),
    DATATABLE_TITLE: translate('quote_list'),
    ADD_NEW_ENTITY: translate('add_new_quote'),
    ENTITY_NAME: translate('quote'),
    RECORD_ENTITY: translate(''),
    searchConfig: { entity: 'client', displayLabels: ['name'], searchFields: 'name' },
    deleteModalLabels: ['number', 'client.name'],
    dataTableColumns: [
      { title: translate('Number'), dataIndex: 'number' },
      { title: translate('Client'), dataIndex: ['client', 'name'] },
      { title: translate('Date'), dataIndex: 'date', render: (date) => dayjs(date).format(dateFormat) },
      { title: translate('expired Date'), dataIndex: 'expiredDate', render: (date) => dayjs(date).format(dateFormat) },
      { title: translate('Total'), dataIndex: 'total', render: (total, record) => moneyFormatter({ amount: total, currency_code: record.currency }) },
      { title: translate('Status'), dataIndex: 'status' },
    ],
  };

  return <QuoteDataTableModule config={config} />;
}
