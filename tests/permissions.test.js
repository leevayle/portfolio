import { describe, expect, it } from 'vitest';
import { canAccessAdminPath, canViewArea, contentSectionsForRole, homePathFor, isSuperadmin } from '../functions/_lib/roles.js';

const api = (role, path, method = 'GET') => canAccessAdminPath(role, `/api/admin/${path}`, method);

describe('who can use which part of the admin', () => {
  it('owner and superadmin can do everything', () => {
    for (const role of ['owner', 'superadmin']) {
      for (const path of ['team', 'sessions', 'backups', 'content', 'analytics', 'audit', 'messages', 'media']) expect(api(role, path)).toBe(true);
      expect(api(role, 'analytics', 'DELETE')).toBe(true);
      expect(isSuperadmin(role)).toBe(true);
    }
  });

  it('admin sees everything except team, sessions and backups, and cannot clear analytics', () => {
    expect(api('admin', 'content', 'PUT')).toBe(true);
    expect(api('admin', 'analytics')).toBe(true);
    expect(api('admin', 'audit')).toBe(true);
    expect(api('admin', 'team')).toBe(false);
    expect(api('admin', 'sessions')).toBe(false);
    expect(api('admin', 'backups')).toBe(false);
    expect(api('admin', 'analytics', 'DELETE')).toBe(false);
  });

  it('journal can only write posts and upload pictures', () => {
    expect(api('journal', 'content', 'GET')).toBe(true);
    expect(api('journal', 'content', 'PUT')).toBe(true);
    expect(api('journal', 'media', 'POST')).toBe(true);
    expect(api('journal', 'video', 'POST')).toBe(true);
    expect(api('journal', 'media', 'DELETE')).toBe(false);
    for (const path of ['messages', 'team', 'analytics', 'audit', 'sessions', 'cv', 'backups']) expect(api('journal', path)).toBe(false);
    expect(contentSectionsForRole('journal')).toEqual(['posts']);
  });

  it('content edits site sections but not messages, settings areas or the Journal', () => {
    expect(api('content', 'cv', 'POST')).toBe(true);
    expect(api('content', 'media', 'DELETE')).toBe(true);
    for (const path of ['messages', 'team', 'analytics', 'audit', 'sessions']) expect(api('content', path)).toBe(false);
    expect(contentSectionsForRole('content')).not.toContain('posts');
    expect(contentSectionsForRole('content')).not.toContain('site');
  });

  it('messages sees only the inbox', () => {
    expect(api('messages', 'messages')).toBe(true);
    expect(api('messages', 'messages/abc/reply', 'POST')).toBe(true);
    expect(api('messages', 'content', 'GET')).toBe(true);
    expect(api('messages', 'content', 'PUT')).toBe(false);
    for (const path of ['media', 'team', 'analytics', 'audit', 'cv']) expect(api('messages', path)).toBe(false);
  });

  it('everyone can read their session and change their own password', () => {
    for (const role of ['journal', 'content', 'messages', 'admin']) {
      expect(api(role, 'session')).toBe(true);
      expect(api(role, 'account', 'POST')).toBe(true);
    }
  });

  it('unknown roles and unknown paths get nothing', () => {
    expect(canAccessAdminPath('hacker', '/api/admin/content', 'GET')).toBe(false);
    expect(api('journal', 'does-not-exist')).toBe(false);
  });

  it('the screens follow the same map', () => {
    expect(canViewArea('journal', 'journal')).toBe(true);
    expect(canViewArea('journal', 'messages')).toBe(false);
    expect(canViewArea('admin', 'team')).toBe(false);
    expect(canViewArea('admin', 'audit')).toBe(true);
    expect(canViewArea('superadmin', 'backup')).toBe(true);
    expect(homePathFor('journal')).toBe('/admin/journal');
    expect(homePathFor('messages')).toBe('/admin/messages');
    expect(homePathFor('admin')).toBe('/admin');
  });
});
