import { useState } from 'react';
import { Button, Card, Form, Input, Space, Typography, message } from 'antd';
import { useDispatch } from 'react-redux';
import { request } from '@/request';
import { logout } from '@/redux/auth/actions';

export default function ChangeTemporaryPassword() {
  const [loading, setLoading] = useState(false);
  const dispatch = useDispatch();
  const onFinish = async (values) => {
    setLoading(true);
    const result = await request.patch({ entity: 'admin/change-temporary-password', jsonData: values });
    setLoading(false);
    if (result?.success) {
      const auth = JSON.parse(window.localStorage.getItem('auth') || '{}');
      if (auth.current) auth.current.mustChangePassword = false;
      window.localStorage.setItem('auth', JSON.stringify(auth));
      message.success('Password updated. Please continue to the ERP.');
      window.location.assign('/');
    }
  };
  return (
    <main style={{ maxWidth: 460, margin: '10vh auto', padding: 16 }}>
      <Card
        title="Change your temporary password"
        extra={
          <Button type="link" onClick={() => dispatch(logout())}>
            Logout
          </Button>
        }
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Typography.Text type="secondary">
            You must replace your temporary password before accessing the ERP.
          </Typography.Text>
          <Form layout="vertical" onFinish={onFinish}>
            <Form.Item name="password" label="New password" rules={[{ required: true }, { min: 8 }]}>
              <Input.Password autoComplete="new-password" />
            </Form.Item>
            <Form.Item name="passwordCheck" label="Confirm password" dependencies={['password']} rules={[{ required: true }, ({ getFieldValue }) => ({ validator(_, value) { return !value || getFieldValue('password') === value ? Promise.resolve() : Promise.reject(new Error('Passwords do not match.')); } })]}>
              <Input.Password autoComplete="new-password" />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={loading} block>Update password</Button>
          </Form>
        </Space>
      </Card>
    </main>
  );
}
