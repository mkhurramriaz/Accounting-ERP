import { useCallback, useEffect, useState } from 'react';
import { Button, List, Popconfirm, Space, Tag, Typography, Upload, message } from 'antd';
import { DeleteOutlined, ReloadOutlined, UploadOutlined } from '@ant-design/icons';
import { request } from '@/request';

const { Text } = Typography;
const entity = 'agent/knowledge/documents';
const inProgress = new Set(['uploaded', 'processing', 'ocr_processing']);
const statusColors = {
  uploaded: 'default',
  processing: 'processing',
  ocr_processing: 'warning',
  indexed: 'success',
  failed: 'error',
};

export default function AIKnowledgeBase() {
  const [documents, setDocuments] = useState([]);
  const [fileList, setFileList] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadDocuments = useCallback(async () => {
    const result = await request.get({ entity });
    if (result?.success) setDocuments(result.data || []);
  }, []);

  useEffect(() => {
    loadDocuments();
    const timer = window.setInterval(loadDocuments, 3000);
    return () => window.clearInterval(timer);
  }, [loadDocuments]);

  const uploadDocuments = async () => {
    if (!fileList.length) return;
    const formData = new FormData();
    fileList.forEach((file) => formData.append('files', file.originFileObj));
    setLoading(true);
    const result = await request.post({ entity, jsonData: formData });
    setLoading(false);
    if (result?.success) {
      setFileList([]);
      message.success('PDF upload started.');
      loadDocuments();
    } else if (result?.data?.length) {
      message.error(result.data.find((item) => item.error)?.error || result.message || 'No PDFs were accepted.');
      setFileList([]);
      loadDocuments();
    } else {
      message.error(result?.message || 'PDF upload failed.');
    }
  };

  const reprocess = async (id) => {
    const result = await request.post({ entity: `${entity}/${id}/reprocess`, jsonData: {} });
    if (result?.success) {
      message.success('Document reprocessing started.');
      loadDocuments();
    } else message.error(result?.message || 'Could not reprocess this document.');
  };

  const remove = async (id) => {
    const result = await request.delete({ entity, id });
    if (result?.success) {
      message.success('Document deleted.');
      loadDocuments();
    } else message.error(result?.message || 'Could not delete this document.');
  };

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Text type="secondary">
        PDF files are stored privately. Scanned pages are OCR processed before indexing.
        Documents that are uploaded, processing, or failed are not available to chat.
      </Text>
      <Upload
        accept=".pdf,application/pdf"
        multiple
        fileList={fileList}
        beforeUpload={() => false}
        onChange={({ fileList: nextFiles }) => setFileList(nextFiles.slice(-10))}
      >
        <Button icon={<UploadOutlined />}>Choose PDFs</Button>
      </Upload>
      <Button type="primary" onClick={uploadDocuments} loading={loading} disabled={!fileList.length}>
        Upload and process
      </Button>
      <List
        bordered
        loading={loading && !documents.length}
        dataSource={documents}
        locale={{ emptyText: 'No knowledge documents uploaded yet.' }}
        renderItem={(document) => (
          <List.Item
            actions={[
              <Button
                key="reprocess"
                type="text"
                icon={<ReloadOutlined />}
                disabled={inProgress.has(document.status)}
                onClick={() => reprocess(document.id)}
                aria-label={`Reprocess ${document.name}`}
              />,
              <Popconfirm
                key="delete"
                title={`Delete ${document.name}?`}
                description="Its indexed chunks will also be removed."
                onConfirm={() => remove(document.id)}
                okText="Delete"
                cancelText="Cancel"
              >
                <Button type="text" danger icon={<DeleteOutlined />} aria-label={`Delete ${document.name}`} />
              </Popconfirm>,
            ]}
          >
            <List.Item.Meta
              title={<Space wrap><Text strong>{document.name}</Text><Tag color={statusColors[document.status]}>{document.status}</Tag></Space>}
              description={(
                <Space direction="vertical" size={2}>
                  <Text type="secondary">
                    Uploaded {new Date(document.uploadedAt).toLocaleString()} · {document.pages} pages · {document.indexedChunks} chunks
                  </Text>
                  {document.status !== 'indexed' && <Text type="warning">Not available to the chatbot until indexing succeeds.</Text>}
                  {document.error && <Text type="danger">{document.error}</Text>}
                </Space>
              )}
            />
          </List.Item>
        )}
      />
    </Space>
  );
}
