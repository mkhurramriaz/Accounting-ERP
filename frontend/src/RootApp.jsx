import './style/app.css';

import { Suspense, lazy } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { App as AntdApp } from 'antd';
import store from '@/redux/store';
import PageLoader from '@/components/PageLoader';
import { bindNotificationApi } from '@/request/notification';

const AiappsyErpOs = lazy(() => import('./apps/Aiappsy-ERPOs'));
import AIAgentPanel from '@/components/AIAgent/AIAgentPanel';

export default function RoutApp() {
  return (
    <BrowserRouter>
      <Provider store={store}>
        <AntdApp>
          <NotificationBridge>
            <Suspense fallback={<PageLoader />}>
              <AiappsyErpOs />
              <AIAgentPanel />
            </Suspense>
          </NotificationBridge>
        </AntdApp>
      </Provider>
    </BrowserRouter>
  );
}

function NotificationBridge({ children }) {
  const { notification } = AntdApp.useApp();
  bindNotificationApi(notification);
  return children;
}
