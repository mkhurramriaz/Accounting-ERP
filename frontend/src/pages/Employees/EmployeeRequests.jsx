import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Collapse, Descriptions, Input, Modal, Select, Space, Table, Tag, Timeline, Typography, message } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { request } from '@/request';

const statusColors = { PENDING: 'gold', PROCESSING: 'blue', APPROVED: 'green', REJECTED: 'red', FAILED: 'volcano' };
const label = (type) => type?.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const details = (record) => record.proposedData || record.snapshot || {};

function recordPath(type, resultId) {
  if (!resultId || !type?.startsWith('CREATE_')) return null;
  const entity = type.split('_')[1]?.toLowerCase();
  return ['invoice', 'quote', 'payment'].includes(entity) ? `/${entity}/read/${resultId}` : null;
}

function summarizeRecord(row) {
  const value = details(row);
  const parts = [];
  if (value.number) parts.push(`#${value.number}${value.year ? `/${value.year}` : ''}`);
  if (value.conversionQuoteId) parts.push(`From Quote ${value.conversionQuoteId}`);
  if (value.client?.name) parts.push(value.client.name);
  if (value.amount !== undefined) parts.push(`Amount: ${value.amount}`);
  else if (value.total !== undefined) parts.push(`Total: ${value.total}`);
  else if (Array.isArray(value.items)) parts.push(`${value.items.length} item(s)`);
  if (!parts.length && row.targetId) parts.push(`Record ${row.targetId}`);
  return parts.join(' · ') || '—';
}

export default function EmployeeRequests({ mine = false }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');
  const [loadingId, setLoadingId] = useState('');
  const [tableLoading, setTableLoading] = useState(false);

  const refresh = useCallback(async () => {
    setTableLoading(true);
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (type) params.set('type', type);
    const result = await request.get({ entity: `approval-requests${params.size ? `?${params}` : ''}` });
    setTableLoading(false);
    if (result?.success) setRows(result.result || []);
  }, [status, type]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const decide = async (record, action, rejectionReason = '') => {
    setLoadingId(record._id);
    const result = await request.patch({
      entity: `approval-requests/${record._id}/${action}`,
      jsonData: action === 'reject' ? { reason: rejectionReason } : {},
    });
    setLoadingId('');
    if (result?.success) {
      message.success(result.message);
      setRejecting(null);
      setReason('');
      refresh();
    }
  };

  const columns = [
    ...(!mine
      ? [
          {
            title: 'Employee',
            render: (_, row) => (
              <div>
                <div>{[row.requester?.name, row.requester?.surname].filter(Boolean).join(' ') || '—'}</div>
                {row.requester?.email && <Typography.Text type="secondary">{row.requester.email}</Typography.Text>}
              </div>
            ),
          },
        ]
      : []),
    { title: 'Request', dataIndex: 'type', render: label },
    { title: 'Details', render: (_, row) => <Typography.Text>{summarizeRecord(row)}</Typography.Text> },
    { title: 'Submitted', dataIndex: 'createdAt', render: (date) => (date ? new Date(date).toLocaleString() : '—') },
    { title: 'Status', dataIndex: 'status', render: (value) => <Tag color={statusColors[value]}>{value}</Tag> },
    {
      title: 'Decision details',
      render: (_, row) => {
        if (row.rejectionReason) return <Typography.Text type="danger">Rejected: {row.rejectionReason}</Typography.Text>;
        if (row.failureReason) return <Typography.Text type="danger">Failed: {row.failureReason}</Typography.Text>;
        const path = recordPath(row.type, row.resultId);
        if (row.resultId) {
          return path ? <Link to={path}>Record: {row.resultId}</Link> : `Result: ${row.resultId}`;
        }
        return '—';
      },
    },
    ...(!mine
      ? [
          {
            title: 'Actions',
            render: (_, row) =>
              row.status === 'PENDING' ? (
                <Space>
                  <Button type="primary" loading={loadingId === row._id} onClick={() => decide(row, 'approve')}>
                    Approve
                  </Button>
                  <Button danger onClick={() => setRejecting(row)}>
                    Reject
                  </Button>
                </Space>
              ) : null,
          },
        ]
      : []),
  ];

  return (
    <Card
      title={mine ? 'My Requests' : 'Employee Requests'}
      extra={
        <Space>
          <Select
            allowClear
            placeholder="All statuses"
            value={status || undefined}
            onChange={(value) => setStatus(value || '')}
            style={{ width: 150 }}
            options={['PENDING', 'APPROVED', 'REJECTED', 'FAILED'].map((value) => ({ value, label: value }))}
          />
          <Select
            allowClear
            placeholder="All request types"
            value={type || undefined}
            onChange={(value) => setType(value || '')}
            style={{ width: 190 }}
            options={['CREATE_INVOICE', 'DELETE_INVOICE', 'CREATE_QUOTE', 'DELETE_QUOTE', 'CREATE_PAYMENT', 'DELETE_PAYMENT'].map((value) => ({
              value,
              label: label(value),
            }))}
          />
          <Button icon={<ReloadOutlined />} onClick={refresh}>
            Refresh
          </Button>
        </Space>
      }
    >
      <Table
        rowKey="_id"
        loading={tableLoading}
        dataSource={rows}
        columns={columns}
        expandable={{
          expandedRowRender: (row) => (
            <>
              <Descriptions size="small" column={2} style={{ marginBottom: 12 }}>
                <Descriptions.Item label="Requested record">{row.targetId || 'New record'}</Descriptions.Item>
                <Descriptions.Item label="Resulting record">{row.resultId || '—'}</Descriptions.Item>
                <Descriptions.Item label="Decision date">
                  {row.decisionAt ? new Date(row.decisionAt).toLocaleString() : '—'}
                </Descriptions.Item>
                <Descriptions.Item label="Decided by">
                  {row.decidedBy
                    ? [row.decidedBy.name, row.decidedBy.surname].filter(Boolean).join(' ') || row.decidedBy.email
                    : '—'}
                </Descriptions.Item>
              </Descriptions>
              <Collapse
                items={[
                  {
                    key: 'details',
                    label: 'Submitted record details',
                    children: (
                      <pre style={{ whiteSpace: 'pre-wrap', maxHeight: 360, overflow: 'auto', margin: 0 }}>
                        {JSON.stringify(details(row), null, 2)}
                      </pre>
                    ),
                  },
                  {
                    key: 'history',
                    label: 'Request history',
                    children: (
                      <Timeline
                        items={(row.history || []).map((entry, idx) => ({
                          key: `${entry.action}-${idx}`,
                          color: statusColors[entry.action] || 'blue',
                          children: (
                            <div>
                              <Tag color={statusColors[entry.action] || 'blue'}>{entry.action}</Tag>
                              <Typography.Text type="secondary">
                                {entry.at ? new Date(entry.at).toLocaleString() : ''}
                              </Typography.Text>
                              {entry.reason && <div>Reason: {entry.reason}</div>}
                              {entry.resultId && <div>Result ID: {entry.resultId}</div>}
                            </div>
                          ),
                        }))}
                      />
                    ),
                  },
                ]}
              />
            </>
          ),
        }}
      />
      <Modal
        title="Reject employee request"
        open={Boolean(rejecting)}
        onCancel={() => {
          setRejecting(null);
          setReason('');
        }}
        onOk={() => rejecting && decide(rejecting, 'reject', reason)}
        confirmLoading={Boolean(loadingId)}
        okText="Reject request"
        okButtonProps={{ danger: true }}
      >
        <Input.TextArea
          rows={4}
          maxLength={1000}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Optional rejection reason"
        />
      </Modal>
    </Card>
  );
}
