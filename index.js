const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
require('dotenv').config()
const express = require('express')
const cors = require('cors')
const { requireUser } = require('./auth')

const app = express()
const port = process.env.PORT || 5000

app.use(cors())
app.use(express.json())

app.get('/', (req, res) => {
    res.send('coffee server in running')
})



const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.n4px1.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;


// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});

// Reject malformed ids before they reach the database.
app.param('id', (req, res, next, id) => {
    if (!ObjectId.isValid(id)) {
        return res.status(400).send({ error: 'Invalid id' });
    }
    next();
});

// Copies only the expected text fields from a request body.
const pick = (body, fields) => Object.fromEntries(
    fields.filter(f => ['string', 'number'].includes(typeof body?.[f])).map(f => [f, body[f]])
);
const visaFields = ['countryName', 'countryImage', 'visaType', 'processingTime', 'fee', 'validity', 'applicationMethod', 'ageRestriction', 'description'];
const documents = body => (Array.isArray(body?.requiredDocuments) ? body.requiredDocuments.map(String) : []);

async function run() {
    try {
        // Connect the client to the server	(optional starting in v4.7)
        // await client.connect();


        const userCollection = client.db('visaDB').collection('users')
        const visaCollection = client.db('visaDB').collection('visa')
        const applyVisaCollection = client.db('visaDB').collection('applyVisa')



        app.get("/allVisa", async (req, res) => {
            const cursor = visaCollection.find({}, { projection: { userEmail: 0 } });
            const result = await cursor.toArray();
            res.send(result)

        })
        app.get("/latestVisa", async (req, res) => {
            try {
                const cursor = visaCollection.find({}, { projection: { userEmail: 0 } }).sort({ createdAt: -1 }).limit(6);
                const result = await cursor.toArray();
                res.send(result)
            }
            catch (error) {
                console.error(error);
                res.status(500).send({ error: "Failed to fetch latest visa records" });
            }


        })

        app.get("/myAddedVisa", requireUser, async (req, res) => {
            try {
                const userEmail = req.userEmail;
                const cursor = visaCollection.find({ userEmail })
                const result = await cursor.toArray();
                res.send(result)
            }
            catch (error) {
                console.error(error);
                res.status(500).send({ error: "Failed to fetch latest visa records" });
            }
        })

        app.get("/applyVisa", requireUser, async (req, res) => {
            try {
                const email = req.userEmail;
                const cursor = applyVisaCollection.find({ email })
                const result = await cursor.toArray();
                res.send(result)
            }
            catch (error) {
                console.error(error);
                res.status(500).send({ error: "Failed to fetch latest visa records" });
            }
        })

        app.delete("/applyVisa/:id", requireUser, async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id), email: req.userEmail };

            try {
                const result = await applyVisaCollection.deleteOne(query);
                res.send(result);
            } catch (error) {
                console.error("Error deleting coffee:", error);
                res.status(500).send({ error: "Failed to delete coffee" });
            }
        });

        app.get("/allVisa/:id", async (req, res) => {
            const id = req.params.id;

            try {
                const visa = await visaCollection.findOne({ _id: new ObjectId(id) }, { projection: { userEmail: 0 } });
                if (visa) {
                    res.send(visa);
                } else {
                    res.status(404).send({ error: "Visa not found" });
                }
            } catch (error) {
                console.error("Error fetching visa details:", error);
                res.status(500).send({ error: "Internal Server Error" });
            }
        });



        app.post('/addVisa', requireUser, async (req, res) => {
            const newVisa = {
                ...pick(req.body, visaFields),
                requiredDocuments: documents(req.body),
                userEmail: req.userEmail,
                createdAt: new Date().toISOString(),
            };

            const result = await visaCollection.insertOne(newVisa)
            res.send(result)
        })


        app.post('/applyVisa', requireUser, async (req, res) => {
            try {
                const newVisa = {
                    ...pick(req.body, ['name', 'country_Name', 'country_Image', 'visa_Type', 'processing_Time', 'Fee', 'Validity', 'Application_method']),
                    email: req.userEmail,
                    Applied_date: new Date().toISOString(),
                };
                const result = await applyVisaCollection.insertOne(newVisa);
                res.send(result);
            } catch (error) {
                console.error("Error handling visa application:", error);
                res.status(500).send({ message: "An error occurred while processing your request." });
            }
        });



        app.put('/allVisa/:id', requireUser, async (req, res) => {
            const id = req.params.id;
            const filter = { _id: new ObjectId(id), userEmail: req.userEmail };

            const updateDoc = {
                $set: { ...pick(req.body, visaFields), requiredDocuments: documents(req.body) },
            };

            try {
                const result = await visaCollection.updateOne(filter, updateDoc);
                res.send(result);
            } catch (error) {
                console.error("Error updating visa:", error);
                res.status(500).send({ error: "Failed to update visa" });
            }
        });


        // User related api
        app.post('/users', requireUser, async (req, res) => {
            const newUser = { ...pick(req.body, ['name', 'photo']), email: req.userEmail };
            const result = await userCollection.insertOne(newUser)
            res.send(result)
        })

        app.patch('/users', requireUser, async (req, res) => {
            const filter = { email: req.userEmail }
            const updateDoc = {
                $set: {
                    lastSignInTime: String(req.body?.lastSignInTime ?? '')
                }

            }
            const result = await userCollection.updateOne(filter, updateDoc)
            res.send(result)
        })


        // Send a ping to confirm a successful connection
        // await client.db("admin").command({ ping: 1 });
        console.log("Pinged your deployment. You successfully connected to MongoDB!");
    } finally {
        // Ensures that the client will close when you finish/error
        // await client.close();
    }
}
run().catch(console.dir);


app.listen(port, () => {
    console.log(`coffee server is running on port: ${port}`)
})