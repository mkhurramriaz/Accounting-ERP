import { useSelector } from 'react-redux';
import { selectCurrentAdmin } from '@/redux/auth/selectors';
import Invoice from '@/pages/Invoice';
import EmployeeRequests from '@/pages/Employees/EmployeeRequests';

export default function RoleDashboard() {
  const current = useSelector(selectCurrentAdmin) || {};
  return current.role === 'employee' ? <EmployeeRequests mine /> : <Invoice />;
}
