import { sendSuccess } from '../../utils/response.js'
import * as reportsService from './reports.service.js'

export async function getSelectionReportHandler(req, res, next) {
  try {
    const report = await reportsService.getSelectionReport(req.params.runId)
    return sendSuccess(req, res, 200, report, { total: report.rows.length })
  } catch (err) {
    return next(err)
  }
}

export async function exportReportHandler(req, res, next) {
  try {
    const result = await reportsService.exportSelectionReport(req.body, req.user)
    return sendSuccess(req, res, 201, result)
  } catch (err) {
    return next(err)
  }
}
