/**
 * Chức năng: điểm điều phối UI; đọc URL route, chọn trang, hiển thị lỗi API.
 * Không viết thuật toán ML trong file này. Thêm trang: sửa router + menu layout.
 */
import { AlertCircle, RefreshCcw } from 'lucide-react';
import { StudioProvider, useStudio } from './StudioContext';
import { useRoute } from './router';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { DashboardPage } from '../pages/DashboardPage';
import { DatasetsPage } from '../pages/DatasetsPage';
import { ModelsPage } from '../pages/ModelsPage';
import { ExperimentsPage } from '../pages/ExperimentsPage';
import { WizardPage } from '../pages/WizardPage';
import { ResultsPage } from '../pages/ResultsPage';
import { SettingsPage } from '../pages/SettingsPage';
function Content() {
  const route=useRoute();const {error,refresh,loading}=useStudio();
  const page={dashboard:<DashboardPage/>,datasets:<DatasetsPage/>,models:<ModelsPage/>,
    experiments:<ExperimentsPage id={route.id}/>,wizard:<WizardPage key={`${route.clone??''}:${route.dataset??''}:${route.model??''}`} route={route}/>,
    results:<ResultsPage id={route.id}/>,settings:<SettingsPage/>}[route.page];
  return <DashboardLayout route={route}>{error&&<div className="global-alert"><AlertCircle size={19}/><span>{error}</span><button onClick={()=>void refresh()}><RefreshCcw size={16}/> Thử lại</button></div>}{loading?<div className="loading-screen">Đang kết nối tới ML Studio API...</div>:page}</DashboardLayout>;
}
export default function App(){return <StudioProvider><Content/></StudioProvider>;}
