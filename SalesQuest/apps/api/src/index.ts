/**
 * SalesQuest API Server
 */

import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { PrismaClient } from '@prisma/client';
import { createAuthRouter } from './routes/auth.js';
import { createMastersRouter } from './routes/masters.js';
import { createAccountsRouter } from './routes/accounts.js';
import { createLeadsRouter } from './routes/leads.js';
import { createProjectsRouter } from './routes/projects.js';
import { createOpportunitiesRouter } from './routes/opportunities.js';
import { createMembersRouter } from './routes/members.js';
import { createDashboardRouter } from './routes/dashboard.js';
import { createSalesTargetsRouter } from './routes/sales-targets.js';
import { createActionLogsRouter } from './routes/action-logs.js';
import { errorMiddleware, notFoundHandler } from './middleware/error.js';

// Prisma Client
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

// App
const app = new Hono();

// Global Middleware
app.use('*', logger());
app.use('*', cors({
  origin: (() => {
    const url = process.env.FRONTEND_URL;
    if (!url && process.env.NODE_ENV === 'production') {
      throw new Error('FRONTEND_URL environment variable is required in production');
    }
    return url ?? 'http://localhost:3000';
  })(),
  credentials: true,
}));
app.use('*', errorMiddleware);

// Health check
app.get('/health', (c) => c.json({ status: 'ok' }));

// API routes
app.get('/api', (c) => c.json({ message: 'SalesQuest API v1' }));

// Auth routes
app.route('/api/v1/auth', createAuthRouter(prisma));

// Masters routes
app.route('/api/v1/masters', createMastersRouter(prisma));

// Accounts routes
app.route('/api/v1/accounts', createAccountsRouter(prisma));

// Leads routes
app.route('/api/v1/leads', createLeadsRouter(prisma));

// Projects routes
app.route('/api/v1/projects', createProjectsRouter(prisma));

// Opportunities routes
app.route('/api/v1/opportunities', createOpportunitiesRouter(prisma));

// Members routes
app.route('/api/v1/members', createMembersRouter(prisma));

// Dashboard routes
app.route('/api/v1/dashboard', createDashboardRouter(prisma));

// Sales Targets routes
app.route('/api/v1/sales-targets', createSalesTargetsRouter(prisma));

// Action Logs routes
app.route('/api/v1/action-logs', createActionLogsRouter(prisma));

// 404 handler
app.notFound(notFoundHandler);

// Start server
const port = parseInt(process.env.PORT ?? '3001', 10);
console.log(`Server running at http://localhost:${port}`);

serve({ fetch: app.fetch, port });

export { app, prisma };
