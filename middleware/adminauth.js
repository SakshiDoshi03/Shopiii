const dotenv = require('dotenv');
dotenv.config();

const adminAuth = (req, res, next) => {
   if (!req.user || req.user.role !== 'admin') {
       return res.status(403).render('unauthorized');
   }

   const demoAdminEmail = process.env.DEMO_ADMIN_EMAIL;
   if (demoAdminEmail) {
       // If a demo admin email is set, only that email may access admin routes
       const userEmail = req.user.email || req.user.name;
       if (!userEmail || String(userEmail).toLowerCase() !== String(demoAdminEmail).toLowerCase()) {
           return res.status(403).render('unauthorized');
       }
   }

   next();
};

module.exports = adminAuth;
