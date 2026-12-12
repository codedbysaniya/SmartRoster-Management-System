import { useEffect, useMemo, useState } from 'react';
import { CalendarRange, Plus, Wrench } from 'lucide-react';
import Sidebar, { NAV_ITEMS } from './components/Sidebar.jsx';
import TopBar from './components/TopBar.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import PublicHolidaysModal from './components/PublicHolidaysModal.jsx';
import EmployeeAvailabilityModal from './components/EmployeeAvailabilityModal.jsx';
import DashboardView from './components/DashboardView.jsx';
import EmployeesView from './components/EmployeesView.jsx';
import BrandsView from './components/BrandsView.jsx';
import ProcessesView from './components/ProcessesView.jsx';
import PodsView from './components/PodsView.jsx';
import MonthlyRosterView from './components/MonthlyRosterView.jsx';
import ConflictsView from './components/ConflictsView.jsx';
import {
  analyzeAvailabilityChangeImpact,
  applyConflictResolution,
  buildRosterReport,
  detectRosterConflicts,
  generateMonthlyRosterWithReport,
  getOrBuildMonthGrid,
  shiftMonthKey,
  syncEmployeeAvailabilityInGrid,
} from './utils/rosterEngine.js';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './utils/storage.js';

export default function App() {
  const [state, setState] = useState(() => loadWorkspaceState());
  const [activeSection, setActiveSection] = useState('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [holidaysModalOpen, setHolidaysModalOpen] = useState(false);
  const [availabilityModalEmpId, setAvailabilityModalEmpId] = useState(null);

  const [rosterScope, setRosterScope] = useState('company'); // 'company' | 'pod' | 'brand' | 'process' | 'employee'
  const [rosterPodFilter, setRosterPodFilter] = useState('All');
  const [rosterBrandFilter, setRosterBrandFilter] = useState('All');
  const [rosterProcessFilter, setRosterProcessFilter] = useState('All');
  const [rosterEmployeeFilter, setRosterEmployeeFilter] = useState('');

  const [createTrigger, setCreateTrigger] = useState(null);
  const [rosterReportMeta, setRosterReportMeta] = useState(null);
  const [availabilityImpact, setAvailabilityImpact] = useState(null);

  useEffect(() => {
    saveWorkspaceState(state);
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  const monthGrid = useMemo(
    () =>
      getOrBuildMonthGrid(
        state.rosterByMonth,
        state.activeMonth,
        state.employees,
        state.brands,
        state.processes,
        state.pods,
        state.publicHolidays
      ),
    [
      state.rosterByMonth,
      state.activeMonth,
      state.employees,
      state.brands,
      state.processes,
      state.pods,
      state.publicHolidays,
    ]
  );

  const conflicts = useMemo(
    () =>
      detectRosterConflicts(
        state.activeMonth,
        monthGrid,
        state.employees,
        state.brands,
        state.processes,
        state.pods,
        state.publicHolidays
      ),
    [
      state.activeMonth,
      monthGrid,
      state.employees,
      state.brands,
      state.processes,
      state.pods,
      state.publicHolidays,
    ]
  );

  const rosterReport = useMemo(() => {
    if (!rosterReportMeta || rosterReportMeta.monthKey !== state.activeMonth) return null;
    const { report } = buildRosterReport(
      state.activeMonth,
      monthGrid,
      state.employees,
      state.brands,
      state.processes,
      state.pods,
      state.publicHolidays,
      rosterReportMeta.employeesScheduled
    );
    return {
      ...report,
      actionLabel: rosterReportMeta.actionLabel,
    };
  }, [
    rosterReportMeta,
    state.activeMonth,
    monthGrid,
    state.employees,
    state.brands,
    state.processes,
    state.pods,
    state.publicHolidays,
  ]);

  const activeAvailabilityEmployee = useMemo(
    () => state.employees.find((e) => e.id === availabilityModalEmpId) || null,
    [state.employees, availabilityModalEmpId]
  );

  const handleChangeMonth = (delta) => {
    setRosterReportMeta(null);
    setAvailabilityImpact(null);
    setState((prev) => ({
      ...prev,
      activeMonth: shiftMonthKey(prev.activeMonth, delta),
    }));
  };

  const handleSelectMonthKey = (monthKey) => {
    if (!monthKey) return;
    setRosterReportMeta(null);
    setAvailabilityImpact(null);
    setState((prev) => ({
      ...prev,
      activeMonth: monthKey,
    }));
  };

  const handleToggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const handleResetDemo = () => {
    const fresh = clearWorkspaceState();
    setState(fresh);
    setRosterScope('company');
    setRosterPodFilter('All');
    setRosterBrandFilter('All');
    setRosterProcessFilter('All');
    setRosterEmployeeFilter('');
    setRosterReportMeta(null);
    setAvailabilityImpact(null);
  };

  // Public Holidays CRUD
  const handleAddHoliday = (holiday) => {
    setState((prev) => ({
      ...prev,
      publicHolidays: [...prev.publicHolidays, holiday],
    }));
  };

  const handleDeleteHoliday = (holidayId) => {
    setState((prev) => ({
      ...prev,
      publicHolidays: prev.publicHolidays.filter((h) => h.id !== holidayId),
    }));
  };

  // Employee CRUD & Post-Generation Availability Gap Detection
  const handleSaveEmployee = (empData) => {
    setState((prev) => {
      const exists = prev.employees.some((e) => e.id === empData.id);
      const employees = exists
        ? prev.employees.map((e) => (e.id === empData.id ? empData : e))
        : [...prev.employees, empData];
      return { ...prev, employees };
    });
  };

  const handleSaveAvailability = (employeeId, availability, syncToRoster) => {
    const prevEmployee = state.employees.find((e) => e.id === employeeId);
    if (!prevEmployee) return;

    const updatedEmployee = { ...prevEmployee, ...availability };
    const updatedEmployees = state.employees.map((emp) =>
      emp.id === employeeId ? updatedEmployee : emp
    );

    const beforeGrid = monthGrid;
    const afterGrid = syncToRoster
      ? syncEmployeeAvailabilityInGrid(
          state.activeMonth,
          prevEmployee,
          updatedEmployee,
          beforeGrid,
          state.brands,
          state.processes,
          state.pods,
          state.publicHolidays
        )
      : beforeGrid;

    const impact = analyzeAvailabilityChangeImpact({
      employee: updatedEmployee,
      monthKey: state.activeMonth,
      beforeGrid,
      afterGrid,
      employees: updatedEmployees,
      brands: state.brands,
      processes: state.processes,
      pods: state.pods,
      publicHolidays: state.publicHolidays,
      syncToRoster,
    });

    setState((prev) => {
      let nextRosterByMonth = prev.rosterByMonth;
      if (syncToRoster) {
        nextRosterByMonth = {
          ...prev.rosterByMonth,
          [prev.activeMonth]: afterGrid,
        };
      }
      return {
        ...prev,
        employees: updatedEmployees,
        rosterByMonth: nextRosterByMonth,
      };
    });

    setAvailabilityImpact(impact);
  };

  const handleDeleteEmployee = (empId) => {
    if (availabilityImpact?.employeeId === empId) {
      setAvailabilityImpact(null);
    }
    setState((prev) => {
      const nextRoster = { ...prev.rosterByMonth };
      Object.keys(nextRoster).forEach((mKey) => {
        if (nextRoster[mKey]?.[empId]) {
          const copy = { ...nextRoster[mKey] };
          delete copy[empId];
          nextRoster[mKey] = copy;
        }
      });
      return {
        ...prev,
        employees: prev.employees.filter((e) => e.id !== empId),
        pods: prev.pods.map((p) =>
          p.leadEmployeeId === empId ? { ...p, leadEmployeeId: '' } : p
        ),
        rosterByMonth: nextRoster,
      };
    });
  };

  // Brand CRUD + Staff Assignment
  const handleSaveBrand = (brandData) => {
    setState((prev) => {
      const exists = prev.brands.some((b) => b.id === brandData.id);
      const brands = exists
        ? prev.brands.map((b) => (b.id === brandData.id ? brandData : b))
        : [...prev.brands, brandData];
      return { ...prev, brands };
    });
  };

  const handleDeleteBrand = (brandId) => {
    if (rosterBrandFilter === brandId) setRosterBrandFilter('All');
    setState((prev) => ({
      ...prev,
      brands: prev.brands.filter((b) => b.id !== brandId),
      processes: prev.processes.map((p) => (p.brandId === brandId ? { ...p, brandId: '' } : p)),
      pods: prev.pods.map((p) => (p.brandId === brandId ? { ...p, brandId: '' } : p)),
      employees: prev.employees.map((e) => ({
        ...e,
        brandIds: (e.brandIds || []).filter((id) => id !== brandId),
      })),
    }));
  };

  const handleAssignBrandEmployees = (brandId, employeeIds) => {
    const selectedSet = new Set(employeeIds);
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((emp) => {
        const current = new Set(emp.brandIds || []);
        if (selectedSet.has(emp.id)) {
          current.add(brandId);
        } else {
          current.delete(brandId);
        }
        return {
          ...emp,
          brandIds: Array.from(current),
        };
      }),
    }));
  };

  // Process CRUD + Staff Assignment
  const handleSaveProcess = (procData) => {
    setState((prev) => {
      const exists = prev.processes.some((p) => p.id === procData.id);
      const processes = exists
        ? prev.processes.map((p) => (p.id === procData.id ? procData : p))
        : [...prev.processes, procData];
      return { ...prev, processes };
    });
  };

  const handleDeleteProcess = (procId) => {
    if (rosterProcessFilter === procId) setRosterProcessFilter('All');
    setState((prev) => ({
      ...prev,
      processes: prev.processes.filter((p) => p.id !== procId),
      pods: prev.pods.map((p) => (p.processId === procId ? { ...p, processId: '' } : p)),
      employees: prev.employees.map((e) => ({
        ...e,
        processIds: (e.processIds || []).filter((id) => id !== procId),
      })),
    }));
  };

  const handleAssignProcessEmployees = (processId, processBrandId, employeeIds) => {
    const selectedSet = new Set(employeeIds);
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((emp) => {
        const currentProcs = new Set(emp.processIds || []);
        const currentBrands = new Set(emp.brandIds || []);
        if (selectedSet.has(emp.id)) {
          currentProcs.add(processId);
          if (processBrandId) currentBrands.add(processBrandId);
        } else {
          currentProcs.delete(processId);
        }
        return {
          ...emp,
          processIds: Array.from(currentProcs),
          brandIds: Array.from(currentBrands),
        };
      }),
    }));
  };

  // Pod CRUD + member & lead assignment
  const handleSavePod = (podData, memberIds) => {
    setState((prev) => {
      const exists = prev.pods.some((p) => p.id === podData.id);
      const pods = exists
        ? prev.pods.map((p) => (p.id === podData.id ? podData : p))
        : [...prev.pods, podData];

      const selectedSet = new Set(memberIds);
      const employees = prev.employees.map((emp) => {
        if (selectedSet.has(emp.id)) {
          const brandSet = new Set(emp.brandIds || []);
          const procSet = new Set(emp.processIds || []);
          if (podData.brandId) brandSet.add(podData.brandId);
          if (podData.processId) procSet.add(podData.processId);
          return {
            ...emp,
            podId: podData.id,
            brandIds: Array.from(brandSet),
            processIds: Array.from(procSet),
          };
        }
        if (emp.podId === podData.id) {
          return { ...emp, podId: '' };
        }
        return emp;
      });

      return { ...prev, pods, employees };
    });
  };

  const handleAssignPodLead = (podId, leadEmployeeId) => {
    setState((prev) => {
      const targetPod = prev.pods.find((p) => p.id === podId);
      if (!targetPod) return prev;

      return {
        ...prev,
        pods: prev.pods.map((p) => (p.id === podId ? { ...p, leadEmployeeId } : p)),
        employees: prev.employees.map((emp) => {
          if (emp.id !== leadEmployeeId) return emp;
          const brandSet = new Set(emp.brandIds || []);
          const procSet = new Set(emp.processIds || []);
          if (targetPod.brandId) brandSet.add(targetPod.brandId);
          if (targetPod.processId) procSet.add(targetPod.processId);
          return {
            ...emp,
            podId: emp.podId || podId,
            brandIds: Array.from(brandSet),
            processIds: Array.from(procSet),
          };
        }),
      };
    });
  };

  const handleDeletePod = (podId) => {
    if (rosterPodFilter === podId) setRosterPodFilter('All');
    setState((prev) => ({
      ...prev,
      pods: prev.pods.filter((p) => p.id !== podId),
      employees: prev.employees.map((e) => (e.podId === podId ? { ...e, podId: '' } : e)),
    }));
  };

  // Roster Updates
  const handleUpdateShift = (employeeId, day, shiftCode) => {
    setState((prev) => {
      const currentMonthGrid = getOrBuildMonthGrid(
        prev.rosterByMonth,
        prev.activeMonth,
        prev.employees,
        prev.brands,
        prev.processes,
        prev.pods,
        prev.publicHolidays
      );
      return {
        ...prev,
        rosterByMonth: {
          ...prev.rosterByMonth,
          [prev.activeMonth]: {
            ...currentMonthGrid,
            [employeeId]: {
              ...currentMonthGrid[employeeId],
              [day]: shiftCode,
            },
          },
        },
      };
    });
  };

  const handleGenerateFullRoster = (targetEmployeeIds = null) => {
    const currentMonthGrid = getOrBuildMonthGrid(
      state.rosterByMonth,
      state.activeMonth,
      state.employees,
      state.brands,
      state.processes,
      state.pods,
      state.publicHolidays
    );
    const { grid } = generateMonthlyRosterWithReport(
      state.activeMonth,
      state.employees,
      state.brands,
      state.processes,
      state.pods,
      state.publicHolidays,
      targetEmployeeIds,
      targetEmployeeIds ? currentMonthGrid : null
    );
    setState((prev) => ({
      ...prev,
      rosterByMonth: {
        ...prev.rosterByMonth,
        [prev.activeMonth]: grid,
      },
    }));
    setAvailabilityImpact(null);
    setRosterReportMeta({
      monthKey: state.activeMonth,
      employeesScheduled: targetEmployeeIds ? targetEmployeeIds.length : state.employees.length,
      actionLabel: 'Monthly Roster Generated',
    });
  };

  const handleValidateRoster = () => {
    setRosterReportMeta({
      monthKey: state.activeMonth,
      employeesScheduled: state.employees.length,
      actionLabel: 'Schedule Validation Complete',
    });
  };

  const handleResolveConflict = (conflict) => {
    setState((prev) => {
      const currentMonthGrid = getOrBuildMonthGrid(
        prev.rosterByMonth,
        prev.activeMonth,
        prev.employees,
        prev.brands,
        prev.processes,
        prev.pods,
        prev.publicHolidays
      );
      const nextGrid = applyConflictResolution(conflict, currentMonthGrid);
      return {
        ...prev,
        rosterByMonth: {
          ...prev.rosterByMonth,
          [prev.activeMonth]: nextGrid,
        },
      };
    });
  };

  const handleResolveAllConflicts = () => {
    setState((prev) => {
      let nextGrid = getOrBuildMonthGrid(
        prev.rosterByMonth,
        prev.activeMonth,
        prev.employees,
        prev.brands,
        prev.processes,
        prev.pods,
        prev.publicHolidays
      );
      for (let pass = 0; pass < 3; pass++) {
        const currentConflicts = detectRosterConflicts(
          prev.activeMonth,
          nextGrid,
          prev.employees,
          prev.brands,
          prev.processes,
          prev.pods,
          prev.publicHolidays
        );
        const fixable = currentConflicts.filter((c) => c.fixType !== 'manual');
        if (fixable.length === 0) break;
        fixable.forEach((c) => {
          nextGrid = applyConflictResolution(c, nextGrid);
        });
      }
      return {
        ...prev,
        rosterByMonth: {
          ...prev.rosterByMonth,
          [prev.activeMonth]: nextGrid,
        },
      };
    });
  };

  // Targeted cross-section navigation into any of the 5 roster views
  const openPodInRoster = (podId) => {
    if (!podId || podId === 'All') {
      setRosterPodFilter('All');
      setRosterScope('company');
    } else {
      setRosterPodFilter(podId);
      setRosterScope('pod');
    }
    setActiveSection('roster');
  };

  const openBrandInRoster = (brandId) => {
    setRosterBrandFilter(brandId || 'All');
    setRosterScope('brand');
    setActiveSection('roster');
  };

  const openProcessInRoster = (processId) => {
    setRosterProcessFilter(processId || 'All');
    setRosterScope('process');
    setActiveSection('roster');
  };

  const openEmployeeInRoster = (employeeId) => {
    setRosterEmployeeFilter(employeeId || '');
    setRosterScope('employee');
    setActiveSection('roster');
  };

  const openConflictInRoster = (conflict) => {
    if (!conflict) {
      setRosterScope('company');
      setActiveSection('roster');
      return;
    }
    if (
      (conflict.type === 'Coverage Gap' || conflict.type === 'Insufficient Staffing') &&
      conflict.processId
    ) {
      openProcessInRoster(conflict.processId);
      return;
    }
    if (conflict.employeeId) {
      openEmployeeInRoster(conflict.employeeId);
      return;
    }
    if (conflict.podId) {
      openPodInRoster(conflict.podId);
      return;
    }
    setRosterScope('company');
    setActiveSection('roster');
  };

  const sectionLabel = NAV_ITEMS.find((n) => n.id === activeSection)?.label || 'Dashboard';

  const topBarPrimaryAction = useMemo(() => {
    switch (activeSection) {
      case 'dashboard':
        return {
          label: 'Monthly Roster',
          icon: CalendarRange,
          onClick: () => setActiveSection('roster'),
        };
      case 'employees':
        return {
          label: 'Add Employee',
          icon: Plus,
          onClick: () => setCreateTrigger('employees'),
        };
      case 'brands':
        return {
          label: 'Add Brand',
          icon: Plus,
          onClick: () => setCreateTrigger('brands'),
        };
      case 'processes':
        return {
          label: 'Add Process',
          icon: Plus,
          onClick: () => setCreateTrigger('processes'),
        };
      case 'pods':
        return {
          label: 'Create Pod',
          icon: Plus,
          onClick: () => setCreateTrigger('pods'),
        };
      case 'roster':
        return {
          label: 'Check Conflicts',
          icon: Wrench,
          onClick: () => setActiveSection('conflicts'),
        };
      case 'conflicts':
        return conflicts.some((c) => c.fixType !== 'manual')
          ? {
              label: 'Resolve All',
              icon: Wrench,
              onClick: handleResolveAllConflicts,
            }
          : {
              label: 'Open Roster',
              icon: CalendarRange,
              onClick: () => setActiveSection('roster'),
            };
      default:
        return null;
    }
  }, [activeSection, conflicts]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        conflictCount={conflicts.length}
        theme={state.theme}
        onToggleTheme={handleToggleTheme}
        onRequestReset={() => setResetConfirmOpen(true)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <TopBar
          sectionLabel={sectionLabel}
          activeMonth={state.activeMonth}
          onChangeMonth={handleChangeMonth}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          primaryAction={topBarPrimaryAction}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {activeSection === 'dashboard' ? (
            <DashboardView
              activeMonth={state.activeMonth}
              onChangeMonth={handleChangeMonth}
              employees={state.employees}
              brands={state.brands}
              processes={state.processes}
              pods={state.pods}
              publicHolidays={state.publicHolidays}
              monthGrid={monthGrid}
              conflicts={conflicts}
              onNavigate={setActiveSection}
              onResolveConflict={handleResolveConflict}
            />
          ) : null}

          {activeSection === 'employees' ? (
            <EmployeesView
              activeMonth={state.activeMonth}
              employees={state.employees}
              brands={state.brands}
              processes={state.processes}
              pods={state.pods}
              availabilityImpact={availabilityImpact}
              onDismissAvailabilityImpact={() => setAvailabilityImpact(null)}
              onInspectProcessGaps={(procId) => openProcessInRoster(procId)}
              onRebalanceRoster={() => handleGenerateFullRoster(null)}
              onSaveEmployee={handleSaveEmployee}
              onDeleteEmployee={handleDeleteEmployee}
              onOpenAvailability={(emp) => setAvailabilityModalEmpId(emp.id)}
              onOpenEmployeeRoster={openEmployeeInRoster}
              onOpenPodRoster={openPodInRoster}
              externalCreateTrigger={createTrigger === 'employees'}
              onClearExternalCreate={() => setCreateTrigger(null)}
            />
          ) : null}

          {activeSection === 'brands' ? (
            <BrandsView
              brands={state.brands}
              processes={state.processes}
              pods={state.pods}
              employees={state.employees}
              publicHolidays={state.publicHolidays}
              onSaveBrand={handleSaveBrand}
              onDeleteBrand={handleDeleteBrand}
              onAssignBrandEmployees={handleAssignBrandEmployees}
              onOpenBrandRoster={openBrandInRoster}
              onOpenHolidays={() => setHolidaysModalOpen(true)}
              externalCreateTrigger={createTrigger === 'brands'}
              onClearExternalCreate={() => setCreateTrigger(null)}
            />
          ) : null}

          {activeSection === 'processes' ? (
            <ProcessesView
              processes={state.processes}
              brands={state.brands}
              pods={state.pods}
              employees={state.employees}
              publicHolidays={state.publicHolidays}
              onSaveProcess={handleSaveProcess}
              onDeleteProcess={handleDeleteProcess}
              onAssignProcessEmployees={handleAssignProcessEmployees}
              onOpenProcessRoster={openProcessInRoster}
              onOpenHolidays={() => setHolidaysModalOpen(true)}
              externalCreateTrigger={createTrigger === 'processes'}
              onClearExternalCreate={() => setCreateTrigger(null)}
            />
          ) : null}

          {activeSection === 'pods' ? (
            <PodsView
              pods={state.pods}
              brands={state.brands}
              processes={state.processes}
              employees={state.employees}
              onSavePod={handleSavePod}
              onDeletePod={handleDeletePod}
              onAssignPodLead={handleAssignPodLead}
              onOpenPodInRoster={openPodInRoster}
              externalCreateTrigger={createTrigger === 'pods'}
              onClearExternalCreate={() => setCreateTrigger(null)}
            />
          ) : null}

          {activeSection === 'roster' ? (
            <MonthlyRosterView
              activeMonth={state.activeMonth}
              onChangeMonth={handleChangeMonth}
              onSelectMonthKey={handleSelectMonthKey}
              employees={state.employees}
              brands={state.brands}
              processes={state.processes}
              pods={state.pods}
              publicHolidays={state.publicHolidays}
              monthGrid={monthGrid}
              conflicts={conflicts}
              lastReport={rosterReport}
              onDismissReport={() => setRosterReportMeta(null)}
              availabilityImpact={availabilityImpact}
              onDismissAvailabilityImpact={() => setAvailabilityImpact(null)}
              rosterScope={rosterScope}
              onChangeRosterScope={setRosterScope}
              podFilter={rosterPodFilter}
              onChangePodFilter={setRosterPodFilter}
              brandFilter={rosterBrandFilter}
              onChangeBrandFilter={setRosterBrandFilter}
              processFilter={rosterProcessFilter}
              onChangeProcessFilter={setRosterProcessFilter}
              employeeFilter={rosterEmployeeFilter}
              onChangeEmployeeFilter={setRosterEmployeeFilter}
              onUpdateShift={handleUpdateShift}
              onGenerateFullRoster={() => handleGenerateFullRoster(null)}
              onValidateRoster={handleValidateRoster}
              onOpenHolidays={() => setHolidaysModalOpen(true)}
              onOpenAvailability={(emp) => setAvailabilityModalEmpId(emp.id)}
              onNavigateConflicts={() => setActiveSection('conflicts')}
            />
          ) : null}

          {activeSection === 'conflicts' ? (
            <ConflictsView
              activeMonth={state.activeMonth}
              conflicts={conflicts}
              onResolveConflict={handleResolveConflict}
              onResolveAll={handleResolveAllConflicts}
              onInspectConflictInRoster={openConflictInRoster}
            />
          ) : null}
        </main>
      </div>

      <EmployeeAvailabilityModal
        employee={activeAvailabilityEmployee}
        activeMonth={state.activeMonth}
        onClose={() => setAvailabilityModalEmpId(null)}
        onSaveAvailability={handleSaveAvailability}
      />

      <PublicHolidaysModal
        isOpen={holidaysModalOpen}
        onClose={() => setHolidaysModalOpen(false)}
        publicHolidays={state.publicHolidays}
        onAddHoliday={handleAddHoliday}
        onDeleteHoliday={handleDeleteHoliday}
      />

      <ConfirmDialog
        isOpen={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={handleResetDemo}
        title="Reset Demo Data"
        message="Restore the initial 32 employees, 7 brands, 10 processes, 9 pods, public holidays, and December 2026 roster? Any unsaved local edits will be replaced."
        confirmLabel="Reset Workspace"
        tone="primary"
      />
    </div>
  );
}
