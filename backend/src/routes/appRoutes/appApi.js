const express = require('express');
const { catchErrors } = require('@/handlers/errorHandlers');
const router = express.Router();

const appControllers = require('@/controllers/appControllers');
const { routesList } = require('@/models/utils');
const approvalRequestController = require('@/controllers/approvalRequestController');
const { managerOnly, requirePasswordChanged } = require('@/middlewares/rbac');

const routerApp = (entity, controller) => {
  const financialEntity = ['invoice', 'quote', 'payment'].includes(entity);
  const create = financialEntity
    ? (req, res) => req.admin?.role === 'employee'
      ? approvalRequestController.submit(req, res, entity, 'create')
      : controller.create(req, res)
    : controller.create;
  const remove = financialEntity
    ? (req, res) => req.admin?.role === 'employee'
      ? approvalRequestController.submit(req, res, entity, 'delete')
      : controller.delete(req, res)
    : controller.delete;
  router.route(`/${entity}/create`).post(catchErrors(create));
  router.route(`/${entity}/read/:id`).get(catchErrors(controller['read']));
  router.route(`/${entity}/update/:id`).patch(catchErrors(controller['update']));
  const deletionHandler = catchErrors(remove);
  if (entity === 'paymentmode' || entity === 'taxes') {
    router.route(`/${entity}/delete/:id`).delete(managerOnly, deletionHandler);
  } else {
    router.route(`/${entity}/delete/:id`).delete(deletionHandler);
  }
  router.route(`/${entity}/search`).get(catchErrors(controller['search']));
  router.route(`/${entity}/list`).get(catchErrors(controller['list']));
  router.route(`/${entity}/listAll`).get(catchErrors(controller['listAll']));
  router.route(`/${entity}/filter`).get(catchErrors(controller['filter']));
  router.route(`/${entity}/summary`).get(catchErrors(controller['summary']));

  if (entity === 'invoice' || entity === 'quote' || entity === 'payment') {
    router.route(`/${entity}/mail`).post(catchErrors(controller['mail']));
  }

  if (entity === 'quote') {
    router.route(`/${entity}/convert/:id`).get(catchErrors((req, res) => req.admin?.role === 'employee'
      ? approvalRequestController.submitQuoteConversion(req, res)
      : controller.convert(req, res)));
  }
};

router.use(requirePasswordChanged);

routesList.forEach(({ entity, controllerName }) => {
  const controller = appControllers[controllerName];
  routerApp(entity, controller);
});

module.exports = router;
