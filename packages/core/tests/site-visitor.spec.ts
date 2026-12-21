import { describe, expect, it } from 'vitest';
import { createSiteResolver, normalizeAnalyticsSite, normalizeHost, normalizeSiteKey } from '../src/site.js';
import { createVisitorHasher, hashVisitor } from '../src/visitor.js';

describe('站点标识解析', () => {
    it('normalizeHost 去端口/方括号/末尾点，取转发链首项', () => {
        expect(normalizeHost('AHAgil.fun:8080')).toBe('ahagil.fun');
        expect(normalizeHost('[::1]:5185')).toBe('[::1]');
        expect(normalizeHost('example.com., proxy')).toBe('example.com');
        expect(normalizeHost('foo.com, bar.com')).toBe('foo.com');
        expect(normalizeHost('')).toBe('');
    });

    it('站点标识白名单', () => {
        expect(normalizeSiteKey(' ECS ')).toBe('ecs');
        expect(normalizeSiteKey('bad site!')).toBe('');
        expect(normalizeSiteKey('a'.repeat(33))).toBe('');
        expect(normalizeAnalyticsSite('a'.repeat(33))).toBe('unknown');
        expect(normalizeAnalyticsSite(undefined)).toBe('unknown');
    });

    it('createSiteResolver：本地 / 精确域名 / 后缀 / vercel 兜底 / forcedSite', () => {
        const resolve = createSiteResolver({
            rules: [
                { site: 'ecs', hosts: ['ahagil.fun', 'www.ahagil.fun'] },
                { site: 'vercel-cn', hosts: ['vercel.ahagil.fun'] },
                { site: 'vercel-global', suffixes: ['.vercel.app'] }
            ]
        });
        expect(resolve('localhost:3000')).toBe('local');
        expect(resolve('127.0.0.1:5185')).toBe('local');
        expect(resolve('ahagil.fun:8080')).toBe('ecs');
        expect(resolve('www.ahagil.fun')).toBe('ecs');
        expect(resolve('vercel.ahagil.fun')).toBe('vercel-cn');
        expect(resolve('demo-123.vercel.app')).toBe('vercel-global');
        expect(resolve('other-vercel-site.example.com')).toBe('vercel');
        expect(resolve('unknown.example.com')).toBe('unknown');
        expect(resolve('')).toBe('unknown');

        const forced = createSiteResolver({ rules: [], forcedSite: 'ecs' });
        expect(forced('anything.example.com')).toBe('ecs');

        const blackfire = createSiteResolver({
            rules: [
                { site: 'vercel-cn', hosts: ['vercel.blackfireai.tech'] },
                { site: 'vercel-global', suffixes: ['.vercel.app'] },
                { site: 'ecs', suffixes: ['blackfireai.tech'] }
            ]
        });
        expect(blackfire('vercel.blackfireai.tech')).toBe('vercel-cn');
        expect(blackfire('blackfireai.tech')).toBe('ecs');
        expect(blackfire('api.blackfireai.tech')).toBe('ecs');
    });
});

describe('匿名访客哈希', () => {
    it('hashVisitor 稳定、不可逆、64 hex 截 32 位', () => {
        const a = hashVisitor('secret', 'visitor:abc');
        expect(a).toMatch(/^[0-9a-f]{32}$/);
        expect(hashVisitor('secret', 'visitor:abc')).toBe(a);
        expect(hashVisitor('other', 'visitor:abc')).not.toBe(a);
    });

    it('createVisitorHasher：合法 visitor 直接哈希，非法/缺失回落 IP+UA', () => {
        const hasher = createVisitorHasher({ secret: 's3cret' });
        const byId = hasher.forEvent('visitor-test-0001', '203.0.113.9', 'UA');
        expect(byId).toBe(hashVisitor('s3cret', 'visitor:visitor-test-0001'));
        const fallback = hasher.forEvent('bad id', '203.0.113.9', 'UA');
        expect(fallback).toBe(hashVisitor('s3cret', 'fallback:203.0.113.9|UA'));
        expect(hasher.forVisitor('bad id')).toBe('');
    });

    it('secret 缺失时走兜底串不崩', () => {
        expect(hashVisitor('', 'seed')).toBe(hashVisitor('analytics-kit-fallback', 'seed'));
    });
});