import React, { useState } from 'react';
import { FloatButton, Drawer, Input, Button, List, Typography, Space, Avatar } from 'antd';
import { RobotOutlined, SendOutlined, UserOutlined } from '@ant-design/icons';
import { request } from '@/request';
import { useSelector } from 'react-redux';
import { selectCurrentAdmin } from '@/redux/auth/selectors';
import { isManagerRole } from '@/components/RoleGuard';

const { Text } = Typography;

export default function AIAgentPanel() {
  const current = useSelector(selectCurrentAdmin) || {};
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { type: 'agent', text: 'Ask me a question about the company PDFs available in the AI Knowledge Base.' }
  ]);
  const [input, setInput] = useState('');

  if (!isManagerRole(current.role)) return null;

  const handleSend = async () => {
    if (!input.trim()) return;
    const userMessage = input;
    setMessages(prev => [...prev, { type: 'user', text: userMessage }]);
    setInput('');
    
    try {
      const result = await request.post({
        entity: 'agent/chat',
        jsonData: { message: userMessage },
      });
      
      if (result?.success) {
        const answer = typeof result.data === 'string' ? result.data : result.data?.answer;
        const sources = typeof result.data === 'object' ? result.data?.sources || [] : [];
        setMessages(prev => [...prev, { type: 'agent', text: answer, sources }]);
      } else {
        setMessages(prev => [...prev, { type: 'agent', text: result?.message || 'The agent request failed. Please try again.' }]);
      }
    } catch (error) {
      setMessages(prev => [...prev, { type: 'agent', text: 'Network error communicating with the agent server.' }]);
    }
  };

  return (
    <>
      <FloatButton
        icon={<RobotOutlined />}
        type="primary"
        style={{ right: 24, bottom: 24, width: 60, height: 60 }}
        onClick={() => setOpen(true)}
        badge={{ dot: true }}
      />
      <Drawer
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <RobotOutlined style={{ fontSize: '24px', color: '#1a73e8' }} />
            <span style={{ fontWeight: 600, fontSize: '18px' }}>Aiappsy-ERP Agent</span>
          </div>
        }
        placement="right"
        onClose={() => setOpen(false)}
        open={open}
        width={400}
        styles={{ body: { display: 'flex', flexDirection: 'column', padding: '16px' } }}
      >
        <div style={{ flex: 1, overflowY: 'auto', marginBottom: '16px' }}>
          <List
            itemLayout="horizontal"
            dataSource={messages}
            renderItem={(msg, index) => (
              <List.Item style={{ borderBottom: 'none' }}>
                <List.Item.Meta
                  avatar={msg.type === 'agent' ? 
                    <Avatar style={{ backgroundColor: '#1a73e8' }} icon={<RobotOutlined />} /> : 
                    <Avatar icon={<UserOutlined />} />
                  }
                  title={<Text strong>{msg.type === 'agent' ? 'Workspace Agent' : 'You'}</Text>}
                  description={
                    <div style={{ 
                      padding: '12px 16px', 
                      backgroundColor: msg.type === 'agent' ? '#f8f9fa' : '#e8f0fe',
                      borderRadius: '8px',
                      color: '#202124',
                      marginTop: '4px'
                    }}>
                      {msg.text}
                      {msg.sources?.length > 0 && (
                        <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid #d9d9d9' }}>
                          <Text strong>Sources</Text>
                          <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
                            {msg.sources.map((source, sourceIndex) => (
                              <li key={`${source.filename}-${source.page}-${sourceIndex}`}>
                                <Text type="secondary">{source.filename} — Page {source.page}</Text>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  }
                />
              </List.Item>
            )}
          />
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Input 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPressEnter={handleSend}
            placeholder="Ask about your company documents..."
            size="large"
            style={{ borderRadius: '24px' }}
          />
          <Button 
            type="primary" 
            shape="circle" 
            size="large" 
            icon={<SendOutlined />} 
            onClick={handleSend}
          />
        </div>
      </Drawer>
    </>
  );
}
