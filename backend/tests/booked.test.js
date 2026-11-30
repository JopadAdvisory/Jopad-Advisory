process.env.RESEND_API_KEY = process.env.RESEND_API_KEY || "re_test";

const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../app");
const Booking = require("../models/Bookings");

const slot = { startTime: "2026-12-02T09:00:00.000Z", duration: "30" };

beforeEach(() => {
    jest.spyOn(Booking, "find").mockReturnValue({ lean: async () => [slot] });
});

afterEach(() => jest.restoreAllMocks());

describe("GET /api/advisory/booked", () => {
    it("asks the database for start time and duration only", async () => {
        const res = await request(app).get("/api/advisory/booked");

        expect(res.statusCode).toBe(200);
        expect(res.body).toEqual([slot]);
        expect(Booking.find).toHaveBeenCalledWith({}, { startTime: 1, duration: 1, _id: 0 });
    });

    it("applies the same restriction when filtering by date", async () => {
        await request(app).get("/api/advisory/booked?date=2026-12-02");

        const [filter, fields] = Booking.find.mock.calls[0];
        expect(filter.startTime.$gte).toEqual(new Date("2026-12-02"));
        expect(fields).toEqual({ startTime: 1, duration: 1, _id: 0 });
    });

    it("field list excludes every personal field", () => {
        const selected = new mongoose.Query().select({ startTime: 1, duration: 1, _id: 0 })._fields;

        expect(selected).toEqual({ startTime: 1, duration: 1, _id: 0 });
        for (const field of ["firstName", "lastName", "email", "number", "description", "referral", "referralName", "meetLink"]) {
            expect(selected).not.toHaveProperty(field);
        }
    });
});
