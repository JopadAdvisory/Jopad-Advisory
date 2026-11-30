const express = require("express");
const router = express.Router();
const axios = require("axios");
const { createMeeting } = require("../utils/googleCalendar");
const { sendBookingEmails } = require("../utils/sendEmail");
const Booking = require("../models/Bookings");

// Public fields for the booking calendar. This endpoint needs no login,
// so it must never return client details (name, email, phone, case notes).
const PUBLIC_SLOT_FIELDS = { startTime: 1, duration: 1, _id: 0 };

// Get booked slots
router.get("/booked", async (req, res) => {
    try {
        const { date } = req.query;
        const filter = date
            ? {
                startTime: {
                    $gte: new Date(date),
                    $lt: new Date(date + "T23:59:59.999Z")
                }
            }
            : {};

        const bookings = await Booking.find(filter, PUBLIC_SLOT_FIELDS).lean();
        res.json(bookings);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Server error" });
    }
});

// Post new bookings
router.post("/book", async (req, res) => {
    try {
        const { 
            time,
            dText,
            dateString,
            dayString,
            duration,
            description,
            email,
            firstName,
            lastName,
            number,
            referral,
            referralName,
            timeRange,
            timeString
        } = req.body;

    
        if (
            !dText || !time || !dateString || !dayString || 
            !description || !duration || !email || 
            !firstName || !lastName || !number || 
            !referral || !timeRange || !timeString) {
            return res.status(400).json({ message: "Missing required fields" });
        }

        const startTime = new Date(time);
        const endTime = new Date(startTime);

        endTime.setMinutes(endTime.getMinutes() + Number(duration));

        const existingBookings = await Booking.find();
        const conflict = existingBookings.some(booking => {
            const existingStart = new Date(booking.startTime);
            const existingEnd = new Date(existingStart);

            existingEnd.setMinutes(existingEnd.getMinutes() + Number(booking.duration));

            return startTime < existingEnd && endTime > existingStart;
        });

        if (conflict) {
            return res.status(409).json({
                message: "This time slot has already been booked"
            });
        }
        
        const meetLink = await createMeeting({
            startTime,
            duration,
            email,
            firstName,
            lastName
        });

        const newBooking = new Booking({
            startTime,
            dText,
            dateString,
            dayString,
            description,
            duration,
            email,
            firstName,
            lastName,
            number,
            referral,
            referralName,
            timeRange,
            timeString,
            meetLink
        });


        await newBooking.save();
    
    try {
            await axios.post("https://api.airtable.com/v0/appfiyT04pNU9buss/Bookings", {
                fields: {
                    "First Name": firstName,
                    "Last Name": lastName,
                    Email: email,
                    "WhatsApp Number": number,
                    Description: description,
                    "How did you hear about us": referral,
                    "Name of referral": referralName,
                    Duration: `${timeRange} (${duration} min)`,
                    "Meet Link": meetLink,
                    Date: `${dayString} ${dateString}`
                }
             },
             {
                headers: {
                "Authorization": `Bearer ${process.env.AIRTABLE_TOKEN}`,
                "Content-Type": "application/json"
                }
             }

            );
            
            console.log("Airtable backup successful");
        } catch (err) {
            console.log("Airtable error:", err.message);
        }


        sendBookingEmails({
            email, 
            firstName, 
            lastName, 
            dayString, 
            referral, 
            dateString, 
            number, 
            description,
            timeString, 
            timeRange, 
            meetLink 
        }).catch(err => {
            console.log("Email failed:", err.message);
        });

        res.status(201).json({
            message: "Booking created",
            booking: newBooking
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Server error", error: err.message })
    }
});

module.exports = router;