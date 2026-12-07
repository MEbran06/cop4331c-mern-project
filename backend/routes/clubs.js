const express = require('express');
const clubs = require('../controllers/clubController');
const { requireAuth } = require('../middleware/auth');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router.use(requireAuth);
router.param('clubId', validateObjectId);

// GET /api/clubs - Search and browse clubs
router.get('/', clubs.searchClubs);
router.get('/:clubId', clubs.getClub);

// GET /api/clubs/:clubId/followers - A club lists its own followers
router.get('/:clubId/followers', clubs.getFollowers);

// POST /api/clubs/:clubId/follow - Toggle follow/unfollow status for a club
router.post('/:clubId/follow', clubs.toggleFollowClub);

module.exports = router;
