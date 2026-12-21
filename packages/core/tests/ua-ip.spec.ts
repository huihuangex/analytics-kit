import { describe, expect, it } from 'vitest';
import { classifyBrowser, classifyDevice, classifyUa } from '../src/ua.js';
import {
    countryNameOf,
    decodeGeoHeader,
    isPrivateIpv4,
    maskIp,
    mergeRegion,
    normalizeIp,
    parseRegionText
} from '../src/ip.js';

const CHROME_WIN =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SAFARI_IPHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const EDGE_WIN = `${CHROME_WIN} Edg/131.0.0.0`;
const WECHAT = `${CHROME_WIN} MicroMessenger/8.0.50`;
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID_TABLET = 'Mozilla/5.0 (Linux; Android 14; SM-X910) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';

describe('UA 归类', () => {
    it('设备：空 UA/爬虫/平板/手机/桌面', () => {
        expect(classifyDevice('')).toBe('unknown');
        expect(classifyDevice('Googlebot/2.1')).toBe('bot');
        expect(classifyDevice('curl/8.0')).toBe('bot');
        expect(classifyDevice(IPAD)).toBe('tablet');
        expect(classifyDevice(ANDROID_TABLET)).toBe('tablet');
        expect(classifyDevice(SAFARI_IPHONE)).toBe('mobile');
        expect(classifyDevice(CHROME_WIN)).toBe('desktop');
    });

    it('浏览器：微信、Edge、Chrome、Safari、未知', () => {
        expect(classifyBrowser('')).toBe('unknown');
        expect(classifyBrowser(WECHAT)).toBe('wechat');
        expect(classifyBrowser(EDGE_WIN)).toBe('edge');
        expect(classifyBrowser(CHROME_WIN)).toBe('chrome');
        expect(classifyBrowser(SAFARI_IPHONE)).toBe('safari');
        expect(classifyBrowser('Opera/9.80 OPR/100.0')).toBe('opera');
        expect(classifyBrowser('Mozilla/5.0 Firefox/133.0')).toBe('firefox');
        expect(classifyBrowser('Mozilla/4.0 MSIE 8.0')).toBe('ie');
        expect(classifyBrowser('SomethingElse')).toBe('other');
    });

    it('classifyUa 同时返回设备与浏览器', () => {
        expect(classifyUa(SAFARI_IPHONE)).toEqual({ device: 'mobile', browser: 'safari' });
    });
});

describe('IP 归一化与掩码', () => {
    it('normalizeIp 去端口/方括号/zone，还原 IPv4-mapped', () => {
        expect(normalizeIp('203.0.113.9:8080')).toBe('203.0.113.9');
        expect(normalizeIp('[2001:db8:1::1]:443')).toBe('2001:db8:1::1');
        expect(normalizeIp('::ffff:203.0.113.9')).toBe('203.0.113.9');
        expect(normalizeIp('fe80::1%en0')).toBe('fe80::1');
        expect(normalizeIp('1.1.1.1, 2.2.2.2')).toBe('1.1.1.1');
        expect(normalizeIp('')).toBe('');
    });

    it('maskIp：IPv4 /24、IPv6 /48、非法为空', () => {
        expect(maskIp('203.0.113.9')).toBe('203.0.113.0/24');
        expect(maskIp('2001:db8:1:2:3:4:5:6')).toBe('2001:db8:1::/48');
        expect(maskIp('2001:0db8:0001::1')).toBe('2001:db8:1::/48');
        expect(maskIp('not-an-ip')).toBe('');
        expect(maskIp('999.1.1.1')).toBe('');
    });

    it('内网判断', () => {
        expect(isPrivateIpv4('192.168.1.2')).toBe(true);
        expect(isPrivateIpv4('172.20.0.1')).toBe(true);
        expect(isPrivateIpv4('10.0.0.1')).toBe(true);
        expect(isPrivateIpv4('8.8.8.8')).toBe(false);
    });
});

describe('地区文本解析与合并', () => {
    it('parseRegionText 取国家/省/市，0 与内网IP 视为空', () => {
        expect(parseRegionText('中国|0|江苏省|南京市|0')).toEqual({ country: '中国', region: '江苏省', city: '南京市' });
        expect(parseRegionText('0|0|0|内网IP|0')).toEqual({ country: '', region: '', city: '' });
        expect(parseRegionText(null)).toEqual({ country: '', region: '', city: '' });
    });

    it('decodeGeoHeader 容忍编码异常，mergeRegion 只补缺失字段', () => {
        expect(decodeGeoHeader('%E6%B1%9F%E8%8B%8F%E7%9C%81')).toBe('江苏省');
        expect(decodeGeoHeader('%E0%A4%A')).toBe('%E0%A4%A');
        expect(mergeRegion({ country: '中国', region: '', city: '' }, { country: 'CN', region: 'Jiangsu', city: 'Nanjing' })).toEqual({
            country: '中国',
            region: 'Jiangsu',
            city: 'Nanjing'
        });
    });

    it('countryNameOf ISO 码转中文名', () => {
        expect(countryNameOf('cn')).toBe('中国');
        expect(countryNameOf('US')).toBe('美国');
        expect(countryNameOf('ZZ')).toBe('ZZ');
        expect(countryNameOf('')).toBe('');
    });
});