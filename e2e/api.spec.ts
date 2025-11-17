import { test, expect } from '@playwright/test';

const API_URL = process.env.API_URL || 'http://localhost:5000/api';

test.describe('API Integration Tests', () => {
  test.describe('Health Check', () => {
    test('should return health status', async ({ request }) => {
      const response = await request.get(`${API_URL}/health`);
      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty('status');
      expect(data.status).toBe('ok');
    });
  });

  test.describe('Nodes API', () => {
    test('should get all nodes', async ({ request }) => {
      const response = await request.get(`${API_URL}/nodes`);
      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty('success');
      expect(data).toHaveProperty('nodes');
    });

    test('should create a node', async ({ request }) => {
      const newNode = {
        name: 'Test Node',
        wsEndpoint: 'ws://localhost:9944',
        type: 'relay',
      };
      const response = await request.post(`${API_URL}/nodes`, {
        data: newNode,
      });
      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty('success');
    });
  });

  test.describe('Alerts API', () => {
    test('should get all alerts', async ({ request }) => {
      const response = await request.get(`${API_URL}/alerts`);
      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty('success');
      expect(data).toHaveProperty('alerts');
    });

    test('should get alert statistics', async ({ request }) => {
      const response = await request.get(`${API_URL}/alerts/stats`);
      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty('success');
      expect(data).toHaveProperty('stats');
    });
  });

  test.describe('Failover API', () => {
    test('should get failover history', async ({ request }) => {
      const response = await request.get(`${API_URL}/failover/history`);
      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty('success');
      expect(data).toHaveProperty('actions');
    });

    test('should get failover statistics', async ({ request }) => {
      const response = await request.get(`${API_URL}/failover/stats`);
      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty('success');
      expect(data).toHaveProperty('stats');
    });

    test('should get failure events', async ({ request }) => {
      const response = await request.get(`${API_URL}/failover/events`);
      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty('success');
      expect(data).toHaveProperty('events');
    });
  });
});
