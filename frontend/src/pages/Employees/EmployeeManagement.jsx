import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Form, Input, Modal, Space, Table, Tag, message } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { request } from '@/request';

export default function EmployeeManagement() {
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [resetEmployee, setResetEmployee] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tableLoading, setTableLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [form] = Form.useForm();
  const [resetForm] = Form.useForm();

  const refresh = useCallback(async () => {
    setTableLoading(true);
    const result = await request.get({ entity: `employees${query ? `?q=${encodeURIComponent(query)}` : ''}` });
    setTableLoading(false);
    if (result?.success) setRows(result.result || []);
  }, [query]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const createEmployee = async (values) => {
    setLoading(true);
    const result = await request.post({ entity: 'employees', jsonData: values });
    setLoading(false);
    if (result?.success) {
      message.success(result.message);
      setOpen(false);
      form.resetFields();
      refresh();
    }
  };

  const setStatus = async (employee, enabled) => {
    const result = await request.patch({ entity: `employees/${employee._id}/status`, jsonData: { enabled } });
    if (result?.success) refresh();
  };

  const resetPassword = async (values) => {
    setResetLoading(true);
    const result = await request.patch({ entity: `employees/${resetEmployee._id}/password`, jsonData: values });
    setResetLoading(false);
    if (result?.success) {
      message.success(result.message);
      setResetEmployee(null);
      resetForm.resetFields();
      refresh();
    }
  };

  return (
    <Card
      title="Employee Management"
      extra={
        <Space>
          <Input.Search placeholder="Search name or email" allowClear onSearch={setQuery} style={{ width: 240 }} />
          <Button icon={<ReloadOutlined />} onClick={refresh}>
            Refresh
          </Button>
          <Button type="primary" onClick={() => setOpen(true)}>
            Create employee
          </Button>
        </Space>
      }
    >
      <Table
        rowKey="_id"
        loading={tableLoading}
        dataSource={rows}
        columns={[
          { title: 'Name', dataIndex: 'name' },
          { title: 'Email', dataIndex: 'email' },
          { title: 'Role', dataIndex: 'role', render: () => <Tag color="blue">Employee</Tag> },
          {
            title: 'Status',
            dataIndex: 'enabled',
            render: (enabled) => <Tag color={enabled ? 'green' : 'default'}>{enabled ? 'Active' : 'Inactive'}</Tag>,
          },
          {
            title: 'Created',
            dataIndex: 'created',
            render: (created) => (created ? new Date(created).toLocaleString() : '—'),
          },
          {
            title: 'Actions',
            key: 'actions',
            render: (_, employee) => (
              <Space>
                <Button onClick={() => setStatus(employee, !employee.enabled)}>
                  {employee.enabled ? 'Deactivate' : 'Activate'}
                </Button>
                <Button onClick={() => setResetEmployee(employee)}>Reset password</Button>
              </Space>
            ),
          },
        ]}
      />
      <Modal title="Create employee" open={open} onCancel={() => setOpen(false)} footer={null} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={createEmployee}>
          <Form.Item name="name" label="Full name" rules={[{ required: true, min: 2 }]}>
            <Input autoComplete="name" />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
            <Input autoComplete="email" />
          </Form.Item>
          <Form.Item name="temporaryPassword" label="Temporary password" rules={[{ required: true, min: 8 }]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="Confirm password"
            dependencies={['temporaryPassword']}
            rules={[
              { required: true, message: 'Please confirm the temporary password.' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('temporaryPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Passwords do not match.'));
                },
              }),
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} block>
            Create employee
          </Button>
        </Form>
      </Modal>
      <Modal
        title={`Reset password${resetEmployee ? ` for ${resetEmployee.name}` : ''}`}
        open={Boolean(resetEmployee)}
        onCancel={() => setResetEmployee(null)}
        footer={null}
        destroyOnClose
      >
        <Form form={resetForm} layout="vertical" onFinish={resetPassword}>
          <Form.Item name="temporaryPassword" label="New temporary password" rules={[{ required: true, min: 8 }]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="Confirm password"
            dependencies={['temporaryPassword']}
            rules={[
              { required: true, message: 'Please confirm the new temporary password.' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('temporaryPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Passwords do not match.'));
                },
              }),
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={resetLoading} block>
            Set temporary password
          </Button>
        </Form>
      </Modal>
    </Card>
  );
}
