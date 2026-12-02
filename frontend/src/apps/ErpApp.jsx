import { useLayoutEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { Layout } from 'antd';

import Navigation from '@/apps/Navigation/NavigationContainer';

import HeaderContent from '@/apps/Header/HeaderContainer';
import PageLoader from '@/components/PageLoader';

import { settingsAction } from '@/redux/settings/actions';

import { selectSettings } from '@/redux/settings/selectors';
import { selectCurrentAdmin } from '@/redux/auth/selectors';
import { isManagerRole } from '@/components/RoleGuard';

import AppRouter from '@/router/AppRouter';

import useResponsive from '@/hooks/useResponsive';

export default function ErpCrmApp() {
  const { Content } = Layout;

  const { isMobile } = useResponsive();

  const dispatch = useDispatch();
  const currentAdmin = useSelector(selectCurrentAdmin);
  const isManager = isManagerRole(currentAdmin?.role);

  useLayoutEffect(() => {
    if (isManager) {
      dispatch(settingsAction.list({ entity: 'setting' }));
    }
  }, [isManager, dispatch]);

  const { isSuccess: settingIsloaded, isLoading: settingIsLoading } = useSelector(selectSettings);

  const canRenderApp = !isManager || settingIsloaded || !settingIsLoading;

  if (canRenderApp && (!isManager || settingIsloaded))
    return (
      <Layout hasSider>
        <Navigation />

        {isMobile ? (
          <Layout style={{ marginLeft: 0 }}>
            <HeaderContent />
            <Content
              style={{
                margin: '40px auto 30px',
                overflow: 'initial',
                width: '100%',
                padding: '0 25px',
                maxWidth: 'none',
              }}
            >
              <AppRouter />
            </Content>
          </Layout>
        ) : (
          <Layout>
            <HeaderContent />
            <Content
              style={{
                margin: '40px auto 30px',
                overflow: 'initial',
                width: '100%',
                padding: '0 50px',
                maxWidth: 1400,
              }}
            >
              <AppRouter />
            </Content>
          </Layout>
        )}
      </Layout>
    );
  else return <PageLoader />;
}
