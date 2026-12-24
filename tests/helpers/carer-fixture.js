'use strict';
// Synthetic identity placeholders for isolated tests only; never real documents.
const photo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB';
const application={consentVersion:require('../../miniprogram/services/care-terms').VERSION,realName:'测试照护人',phone:'13800000000',petPhoto:photo,identityPhotos:{front:photo,back:photo},services:['feed'],pets:['cat'],experienceYears:'1to3',availability:['weekday','evening'],introduction:'',accepted:true};
const review={identity:true,phone:true,services:true,petPhoto:true};
module.exports={application,review,photo};
