import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, test, expect, vi, beforeEach } from 'vitest';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import DashboardPage from '../pages/DashboardPage';
import api from '../api/client';

vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  setCsrfToken: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { _id: 'u1', name: 'Test User', email: 'test@taskflow.dev', role: 'member' },
    login: vi.fn().mockResolvedValue({}),
    register: vi.fn().mockResolvedValue({}),
    logout: vi.fn(),
  }),
}));

describe('TaskFlow Frontend Components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders LoginPage form and submits credentials', async () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/Welcome back/i)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/you@company.com/i), {
      target: { value: 'alice@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••••••/i), {
      target: { value: 'Password123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Sign In/i })).toBeEnabled();
    });
  });

  test('renders RegisterPage form fields', () => {
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/Create your account/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Alex Morgan/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Minimum 8 characters/i)).toBeInTheDocument();
  });

  test('renders DashboardPage analytics cards and project progress from API summary', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        summary: {
          totalProjects: 2,
          totalTasks: 5,
          completedTasks: 2,
          inProgressTasks: 2,
          pendingTasks: 1,
          overdueTasks: 1,
          byStatus: { completed: 2, 'in progress': 2, todo: 1 },
          byPriority: { urgent: 1, high: 2, medium: 1, low: 1 },
          perProject: [
            { projectId: 'p1', name: 'Core API', key: 'API', total: 5, completed: 2, progress: 40 },
          ],
          upcomingDeadlines: [],
        },
      },
    });

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Dashboard Overview/i)).toBeInTheDocument();
    expect(screen.getByText('Core API')).toBeInTheDocument();
    expect(screen.getByText(/2\/5 tasks \(40%\)/i)).toBeInTheDocument();
  });
});