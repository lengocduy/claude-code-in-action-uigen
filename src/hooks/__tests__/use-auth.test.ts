import { describe, it, beforeEach, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import { signIn as signInAction, signUp as signUpAction } from '@/actions';
import { getAnonWorkData, clearAnonWork } from '@/lib/anon-work-tracker';
import { getProjects } from '@/actions/get-projects';
import { createProject } from '@/actions/create-project';
import { useAuth } from '../use-auth';

vi.mock('next/navigation');
vi.mock('@/actions');
vi.mock('@/lib/anon-work-tracker');
vi.mock('@/actions/get-projects');
vi.mock('@/actions/create-project');

describe('useAuth', () => {
  const mockPush = vi.fn();
  const mockProjectId = 'project-123';
  const mockEmail = 'test@example.com';
  const mockPassword = 'password123';

  beforeEach(() => {
    vi.clearAllMocks();
    (useRouter as any).mockReturnValue({ push: mockPush });
  });

  describe('signIn', () => {
    it('should sign in successfully with anonymous work', async () => {
      const anonMessages = [{ id: 1, content: 'test' }];
      const anonFileData = { 'file.tsx': { content: 'code' } };

      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue({
        messages: anonMessages,
        fileSystemData: anonFileData,
      });
      (createProject as any).mockResolvedValue({ id: mockProjectId });

      const { result } = renderHook(() => useAuth());

      let signInResult;
      await act(async () => {
        signInResult = await result.current.signIn(mockEmail, mockPassword);
      });

      expect(signInAction).toHaveBeenCalledWith(mockEmail, mockPassword);
      expect(createProject).toHaveBeenCalledWith({
        name: expect.stringContaining('Design from'),
        messages: anonMessages,
        data: anonFileData,
      });
      expect(clearAnonWork).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith(`/${mockProjectId}`);
      expect(signInResult?.success).toBe(true);
    });

    it('should redirect to most recent project when no anonymous work exists', async () => {
      const existingProject = { id: 'existing-project-1' };

      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue([existingProject]);

      const { result } = renderHook(() => useAuth());

      await act(async () => {
        await result.current.signIn(mockEmail, mockPassword);
      });

      expect(getProjects).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith('/existing-project-1');
      expect(createProject).not.toHaveBeenCalled();
    });

    it('should create a new project when no projects exist', async () => {
      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue([]);
      (createProject as any).mockResolvedValue({ id: 'new-project' });

      const { result } = renderHook(() => useAuth());

      await act(async () => {
        await result.current.signIn(mockEmail, mockPassword);
      });

      expect(createProject).toHaveBeenCalledWith({
        name: expect.stringMatching(/^New Design #\d+$/),
        messages: [],
        data: {},
      });
      expect(mockPush).toHaveBeenCalledWith('/new-project');
    });

    it('should return error when sign in fails', async () => {
      const errorResult = { success: false, error: 'Invalid credentials' };
      (signInAction as any).mockResolvedValue(errorResult);

      const { result } = renderHook(() => useAuth());

      let signInResult;
      await act(async () => {
        signInResult = await result.current.signIn(mockEmail, mockPassword);
      });

      expect(signInResult).toEqual(errorResult);
      expect(mockPush).not.toHaveBeenCalled();
      expect(getAnonWorkData).not.toHaveBeenCalled();
    });

    it('should manage loading state during sign in', async () => {
      (signInAction as any).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({ success: true }), 50))
      );
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue([]);
      (createProject as any).mockResolvedValue({ id: 'project-1' });

      const { result } = renderHook(() => useAuth());

      expect(result.current.isLoading).toBe(false);

      let signInPromise;
      act(() => {
        signInPromise = result.current.signIn(mockEmail, mockPassword);
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(true);
      });

      await act(async () => {
        await signInPromise;
      });

      expect(result.current.isLoading).toBe(false);
    });

    it('should set loading to false even when sign in fails', async () => {
      (signInAction as any).mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() => useAuth());

      try {
        await act(async () => {
          await result.current.signIn(mockEmail, mockPassword);
        });
      } catch {
        // Expected to throw
      }

      expect(result.current.isLoading).toBe(false);
    });
  });

  describe('signUp', () => {
    it('should sign up successfully with anonymous work', async () => {
      const anonMessages = [{ id: 1, content: 'test' }];
      const anonFileData = { 'file.tsx': { content: 'code' } };

      (signUpAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue({
        messages: anonMessages,
        fileSystemData: anonFileData,
      });
      (createProject as any).mockResolvedValue({ id: mockProjectId });

      const { result } = renderHook(() => useAuth());

      let signUpResult;
      await act(async () => {
        signUpResult = await result.current.signUp(mockEmail, mockPassword);
      });

      expect(signUpAction).toHaveBeenCalledWith(mockEmail, mockPassword);
      expect(createProject).toHaveBeenCalledWith({
        name: expect.stringContaining('Design from'),
        messages: anonMessages,
        data: anonFileData,
      });
      expect(clearAnonWork).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith(`/${mockProjectId}`);
      expect(signUpResult?.success).toBe(true);
    });

    it('should redirect to most recent project when no anonymous work exists', async () => {
      const existingProject = { id: 'existing-project-1' };

      (signUpAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue([existingProject]);

      const { result } = renderHook(() => useAuth());

      await act(async () => {
        await result.current.signUp(mockEmail, mockPassword);
      });

      expect(getProjects).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith('/existing-project-1');
    });

    it('should create a new project when no projects exist', async () => {
      (signUpAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue([]);
      (createProject as any).mockResolvedValue({ id: 'new-project' });

      const { result } = renderHook(() => useAuth());

      await act(async () => {
        await result.current.signUp(mockEmail, mockPassword);
      });

      expect(createProject).toHaveBeenCalledWith({
        name: expect.stringMatching(/^New Design #\d+$/),
        messages: [],
        data: {},
      });
      expect(mockPush).toHaveBeenCalledWith('/new-project');
    });

    it('should return error when sign up fails', async () => {
      const errorResult = { success: false, error: 'Email already exists' };
      (signUpAction as any).mockResolvedValue(errorResult);

      const { result } = renderHook(() => useAuth());

      let signUpResult;
      await act(async () => {
        signUpResult = await result.current.signUp(mockEmail, mockPassword);
      });

      expect(signUpResult).toEqual(errorResult);
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('should manage loading state during sign up', async () => {
      (signUpAction as any).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({ success: true }), 50))
      );
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue([]);
      (createProject as any).mockResolvedValue({ id: 'project-1' });

      const { result } = renderHook(() => useAuth());

      expect(result.current.isLoading).toBe(false);

      let signUpPromise;
      act(() => {
        signUpPromise = result.current.signUp(mockEmail, mockPassword);
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(true);
      });

      await act(async () => {
        await signUpPromise;
      });

      expect(result.current.isLoading).toBe(false);
    });
  });

  describe('edge cases', () => {
    it('should handle empty anonymous work messages', async () => {
      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue({
        messages: [],
        fileSystemData: {},
      });
      (getProjects as any).mockResolvedValue([{ id: 'project-1' }]);

      const { result } = renderHook(() => useAuth());

      await act(async () => {
        await result.current.signIn(mockEmail, mockPassword);
      });

      expect(createProject).not.toHaveBeenCalled();
      expect(getProjects).toHaveBeenCalled();
    });

    it('should handle multiple projects and select the first one', async () => {
      const projects = [
        { id: 'project-1' },
        { id: 'project-2' },
        { id: 'project-3' },
      ];

      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue(projects);

      const { result } = renderHook(() => useAuth());

      await act(async () => {
        await result.current.signIn(mockEmail, mockPassword);
      });

      expect(mockPush).toHaveBeenCalledWith('/project-1');
    });

    it('should preserve error information from failed actions', async () => {
      const errorDetails = {
        success: false,
        error: 'Invalid credentials',
        code: 'AUTH_INVALID',
      };
      (signInAction as any).mockResolvedValue(errorDetails);

      const { result } = renderHook(() => useAuth());

      let response;
      await act(async () => {
        response = await result.current.signIn(mockEmail, mockPassword);
      });

      expect(response).toEqual(errorDetails);
    });

    it('should handle project creation error gracefully', async () => {
      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue([]);
      (createProject as any).mockRejectedValue(new Error('DB error'));

      const { result } = renderHook(() => useAuth());

      await expect(
        act(async () => {
          await result.current.signIn(mockEmail, mockPassword);
        })
      ).rejects.toThrow('DB error');
    });
  });

  describe('return values', () => {
    it('should return signIn, signUp, and isLoading', () => {
      const { result } = renderHook(() => useAuth());

      expect(result.current).toHaveProperty('signIn');
      expect(result.current).toHaveProperty('signUp');
      expect(result.current).toHaveProperty('isLoading');
      expect(typeof result.current.signIn).toBe('function');
      expect(typeof result.current.signUp).toBe('function');
      expect(typeof result.current.isLoading).toBe('boolean');
    });

    it('should have isLoading false initially', () => {
      const { result } = renderHook(() => useAuth());

      expect(result.current.isLoading).toBe(false);
    });
  });
});
